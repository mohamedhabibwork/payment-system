import { Injectable } from '@nestjs/common';
import { eq, and, isNull } from 'drizzle-orm';
import { DatabaseService } from '@app/database';
import { wallets, walletTransactions } from '@app/database';
import { generateReferenceId } from '@app/common';

@Injectable()
export class WalletService {
  constructor(private readonly db: DatabaseService) {}

  async createWallet(data: any) {
    const [wallet] = await this.db.db.insert(wallets).values({
      tenantId: data.tenant_id,
      customerId: data.customer_id,
      currencyId: data.currency_id,
      walletTypeId: data.wallet_type_id,
      walletAddress: data.wallet_address,
      balance: '0',
      reservedBalance: '0',
      availableBalance: '0',
      isDefault: data.is_default || false,
      active: true,
      metadata: data.metadata ? JSON.parse(data.metadata) : null,
      createdBy: data.created_by,
    }).returning();

    return this.formatWallet(wallet);
  }

  async getWallet(data: any) {
    let condition;
    
    if (data.id) {
      condition = eq(wallets.id, data.id);
    } else if (data.uuid) {
      condition = eq(wallets.uuid, data.uuid);
    } else if (data.wallet_address) {
      condition = eq(wallets.walletAddress, data.wallet_address);
    }

    const [wallet] = await this.db.db
      .select()
      .from(wallets)
      .where(
        and(
          condition,
          eq(wallets.tenantId, data.tenant_id),
          isNull(wallets.deletedAt)
        )
      )
      .limit(1);

    if (!wallet) {
      throw new Error('Wallet not found');
    }

    return this.formatWallet(wallet);
  }

  async listWallets(data: any) {
    const conditions = [
      eq(wallets.tenantId, data.tenant_id),
      isNull(wallets.deletedAt),
    ];

    if (data.customer_id) {
      conditions.push(eq(wallets.customerId, data.customer_id));
    }

    if (data.currency_id) {
      conditions.push(eq(wallets.currencyId, data.currency_id));
    }

    if (data.active_only) {
      conditions.push(eq(wallets.active, true));
    }

    const walletList = await this.db.db
      .select()
      .from(wallets)
      .where(and(...conditions));

    return {
      wallets: walletList.map(w => this.formatWallet(w)),
      total: walletList.length,
    };
  }

  async getBalance(data: any) {
    const [wallet] = await this.db.db
      .select()
      .from(wallets)
      .where(
        and(
          eq(wallets.id, data.wallet_id),
          eq(wallets.tenantId, data.tenant_id),
          isNull(wallets.deletedAt)
        )
      )
      .limit(1);

    if (!wallet) {
      throw new Error('Wallet not found');
    }

    return {
      balance: wallet.balance,
      reserved_balance: wallet.reservedBalance,
      available_balance: wallet.availableBalance,
    };
  }

  async deposit(data: any) {
    // Use database transaction for atomic operation
    const result = await this.db.db.transaction(async (tx) => {
      // Lock and get wallet
      const [wallet] = await tx
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.id, data.wallet_id),
            eq(wallets.tenantId, data.tenant_id),
            isNull(wallets.deletedAt)
          )
        )
        .limit(1);

      if (!wallet) {
        throw new Error('Wallet not found');
      }

      const amount = parseFloat(data.amount);
      const balanceBefore = parseFloat(wallet.balance);
      const balanceAfter = balanceBefore + amount;

      // Create transaction record
      const [transaction] = await tx.insert(walletTransactions).values({
        tenantId: data.tenant_id,
        walletId: data.wallet_id,
        transactionTypeId: data.transaction_type_id || 1, // deposit
        statusId: 2, // completed
        relatedTransactionId: data.related_transaction_id,
        referenceId: generateReferenceId(),
        amount: data.amount,
        fee: '0',
        netAmount: data.amount,
        balanceBefore: balanceBefore.toString(),
        balanceAfter: balanceAfter.toString(),
        description: data.description,
        metadata: data.metadata ? JSON.parse(data.metadata) : null,
        processedAt: new Date(),
        createdBy: data.created_by,
      }).returning();

      // Update wallet balance
      await tx
        .update(wallets)
        .set({
          balance: balanceAfter.toString(),
          availableBalance: (balanceAfter - parseFloat(wallet.reservedBalance)).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, data.wallet_id));

      return transaction;
    });

    return this.formatTransaction(result);
  }

  async withdraw(data: any) {
    const result = await this.db.db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.id, data.wallet_id),
            eq(wallets.tenantId, data.tenant_id),
            isNull(wallets.deletedAt)
          )
        )
        .limit(1);

      if (!wallet) {
        throw new Error('Wallet not found');
      }

      const amount = parseFloat(data.amount);
      const fee = parseFloat(data.fee || '0');
      const totalDeduction = amount + fee;
      const balanceBefore = parseFloat(wallet.balance);
      const availableBalance = parseFloat(wallet.availableBalance);

      // Check if sufficient balance
      if (availableBalance < totalDeduction) {
        throw new Error('Insufficient balance');
      }

      const balanceAfter = balanceBefore - totalDeduction;

      const [transaction] = await tx.insert(walletTransactions).values({
        tenantId: data.tenant_id,
        walletId: data.wallet_id,
        transactionTypeId: 2, // withdrawal
        statusId: 2, // completed
        referenceId: generateReferenceId(),
        amount: data.amount,
        fee: data.fee || '0',
        netAmount: (amount - fee).toString(),
        balanceBefore: balanceBefore.toString(),
        balanceAfter: balanceAfter.toString(),
        description: data.description,
        metadata: data.metadata ? JSON.parse(data.metadata) : null,
        processedAt: new Date(),
        createdBy: data.created_by,
      }).returning();

      await tx
        .update(wallets)
        .set({
          balance: balanceAfter.toString(),
          availableBalance: (balanceAfter - parseFloat(wallet.reservedBalance)).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, data.wallet_id));

      return transaction;
    });

    return this.formatTransaction(result);
  }

  async transfer(data: any) {
    const result = await this.db.db.transaction(async (tx) => {
      // From wallet
      const [fromWallet] = await tx
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.id, data.from_wallet_id),
            eq(wallets.tenantId, data.tenant_id),
            isNull(wallets.deletedAt)
          )
        )
        .limit(1);

      if (!fromWallet) {
        throw new Error('Source wallet not found');
      }

      // To wallet
      const [toWallet] = await tx
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.id, data.to_wallet_id),
            eq(wallets.tenantId, data.tenant_id),
            isNull(wallets.deletedAt)
          )
        )
        .limit(1);

      if (!toWallet) {
        throw new Error('Destination wallet not found');
      }

      const amount = parseFloat(data.amount);
      const fromBalanceBefore = parseFloat(fromWallet.balance);
      const toBalanceBefore = parseFloat(toWallet.balance);

      if (parseFloat(fromWallet.availableBalance) < amount) {
        throw new Error('Insufficient balance');
      }

      const fromBalanceAfter = fromBalanceBefore - amount;
      const toBalanceAfter = toBalanceBefore + amount;
      const referenceId = generateReferenceId();

      // Create transfer out transaction
      const [fromTransaction] = await tx.insert(walletTransactions).values({
        tenantId: data.tenant_id,
        walletId: data.from_wallet_id,
        transactionTypeId: 4, // transfer_out
        statusId: 2, // completed
        referenceId,
        amount: data.amount,
        fee: '0',
        netAmount: data.amount,
        balanceBefore: fromBalanceBefore.toString(),
        balanceAfter: fromBalanceAfter.toString(),
        description: data.description,
        processedAt: new Date(),
        createdBy: data.created_by,
      }).returning();

      // Create transfer in transaction
      const [toTransaction] = await tx.insert(walletTransactions).values({
        tenantId: data.tenant_id,
        walletId: data.to_wallet_id,
        transactionTypeId: 3, // transfer_in
        statusId: 2, // completed
        referenceId,
        amount: data.amount,
        fee: '0',
        netAmount: data.amount,
        balanceBefore: toBalanceBefore.toString(),
        balanceAfter: toBalanceAfter.toString(),
        description: data.description,
        processedAt: new Date(),
        createdBy: data.created_by,
      }).returning();

      // Update both wallets
      await tx
        .update(wallets)
        .set({
          balance: fromBalanceAfter.toString(),
          availableBalance: (fromBalanceAfter - parseFloat(fromWallet.reservedBalance)).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, data.from_wallet_id));

      await tx
        .update(wallets)
        .set({
          balance: toBalanceAfter.toString(),
          availableBalance: (toBalanceAfter - parseFloat(toWallet.reservedBalance)).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, data.to_wallet_id));

      return { fromTransaction, toTransaction };
    });

    return {
      from_transaction: this.formatTransaction(result.fromTransaction),
      to_transaction: this.formatTransaction(result.toTransaction),
    };
  }

  async processPaymentFromWallet(data: any) {
    const result = await this.db.db.transaction(async (tx) => {
      const [wallet] = await tx
        .select()
        .from(wallets)
        .where(
          and(
            eq(wallets.id, data.wallet_id),
            eq(wallets.tenantId, data.tenant_id),
            isNull(wallets.deletedAt)
          )
        )
        .limit(1);

      if (!wallet) {
        throw new Error('Wallet not found');
      }

      const amount = parseFloat(data.amount);
      const balanceBefore = parseFloat(wallet.balance);

      if (parseFloat(wallet.availableBalance) < amount) {
        throw new Error('Insufficient balance');
      }

      const balanceAfter = balanceBefore - amount;

      const [transaction] = await tx.insert(walletTransactions).values({
        tenantId: data.tenant_id,
        walletId: data.wallet_id,
        transactionTypeId: 5, // payment
        statusId: 2, // completed
        relatedSubscriptionId: data.subscription_id,
        relatedInvoiceId: data.invoice_id,
        referenceId: generateReferenceId(),
        amount: data.amount,
        fee: '0',
        netAmount: data.amount,
        balanceBefore: balanceBefore.toString(),
        balanceAfter: balanceAfter.toString(),
        description: data.description,
        processedAt: new Date(),
        createdBy: data.created_by,
      }).returning();

      await tx
        .update(wallets)
        .set({
          balance: balanceAfter.toString(),
          availableBalance: (balanceAfter - parseFloat(wallet.reservedBalance)).toString(),
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, data.wallet_id));

      return transaction;
    });

    return this.formatTransaction(result);
  }

  async getTransaction(data: any) {
    let condition;
    
    if (data.id) {
      condition = eq(walletTransactions.id, data.id);
    } else if (data.uuid) {
      condition = eq(walletTransactions.uuid, data.uuid);
    } else if (data.reference_id) {
      condition = eq(walletTransactions.referenceId, data.reference_id);
    }

    const [transaction] = await this.db.db
      .select()
      .from(walletTransactions)
      .where(
        and(
          condition,
          eq(walletTransactions.tenantId, data.tenant_id),
          isNull(walletTransactions.deletedAt)
        )
      )
      .limit(1);

    if (!transaction) {
      throw new Error('Transaction not found');
    }

    return this.formatTransaction(transaction);
  }

  async listTransactions(data: any) {
    const page = data.page || 1;
    const limit = data.limit || 10;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(walletTransactions.tenantId, data.tenant_id),
      isNull(walletTransactions.deletedAt),
    ];

    if (data.wallet_id) {
      conditions.push(eq(walletTransactions.walletId, data.wallet_id));
    }

    if (data.transaction_type_id) {
      conditions.push(eq(walletTransactions.transactionTypeId, data.transaction_type_id));
    }

    const transactionList = await this.db.db
      .select()
      .from(walletTransactions)
      .where(and(...conditions))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await this.db.db
      .select({ count: walletTransactions.id })
      .from(walletTransactions)
      .where(and(...conditions));

    return {
      transactions: transactionList.map(t => this.formatTransaction(t)),
      total: count || 0,
      page,
      limit,
    };
  }

  private formatWallet(wallet: any) {
    return {
      id: wallet.id,
      uuid: wallet.uuid,
      tenant_id: wallet.tenantId,
      customer_id: wallet.customerId,
      currency_id: wallet.currencyId,
      wallet_type_id: wallet.walletTypeId,
      wallet_address: wallet.walletAddress || '',
      balance: wallet.balance,
      reserved_balance: wallet.reservedBalance,
      available_balance: wallet.availableBalance,
      is_default: wallet.isDefault,
      active: wallet.active,
      metadata: JSON.stringify(wallet.metadata || {}),
      created_at: wallet.createdAt?.toISOString() || '',
      updated_at: wallet.updatedAt?.toISOString() || '',
    };
  }

  private formatTransaction(transaction: any) {
    return {
      id: transaction.id,
      uuid: transaction.uuid,
      tenant_id: transaction.tenantId,
      wallet_id: transaction.walletId,
      transaction_type_id: transaction.transactionTypeId,
      status_id: transaction.statusId,
      related_subscription_id: transaction.relatedSubscriptionId || 0,
      related_invoice_id: transaction.relatedInvoiceId || 0,
      related_transaction_id: transaction.relatedTransactionId || 0,
      reference_id: transaction.referenceId,
      amount: transaction.amount,
      fee: transaction.fee,
      net_amount: transaction.netAmount,
      balance_before: transaction.balanceBefore,
      balance_after: transaction.balanceAfter,
      description: transaction.description || '',
      metadata: JSON.stringify(transaction.metadata || {}),
      processed_at: transaction.processedAt?.toISOString() || '',
      created_at: transaction.createdAt?.toISOString() || '',
    };
  }
}

import KcAdminClient from '@keycloak/keycloak-admin-client';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

const kcAdminClient = new KcAdminClient({
  baseUrl: process.env.KEYCLOAK_URL || 'http://localhost:8080',
  realmName: 'master',
});

const pool = new Pool({
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432'),
  user: process.env.DATABASE_USER || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'postgres',
  database: process.env.DATABASE_NAME || 'payment_saas',
});

const REALM_NAME = 'payment-saas';
const CLIENT_ID = 'payment-saas-api';

async function authenticateAdmin() {
  console.log('Authenticating with Keycloak...');
  await kcAdminClient.auth({
    username: process.env.KEYCLOAK_ADMIN_USER || 'admin',
    password: process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin',
    grantType: 'password',
    clientId: 'admin-cli',
  });
  console.log('Authenticated successfully');
}

async function createRealm() {
  console.log(`Creating realm: ${REALM_NAME}...`);
  
  try {
    await kcAdminClient.realms.create({
      realm: REALM_NAME,
      enabled: true,
      displayName: 'Payment SaaS Platform',
      accessTokenLifespan: 1800, // 30 minutes
      ssoSessionIdleTimeout: 3600, // 1 hour
      ssoSessionMaxLifespan: 36000, // 10 hours
      registrationAllowed: false,
      loginWithEmailAllowed: true,
      duplicateEmailsAllowed: false,
      resetPasswordAllowed: true,
      editUsernameAllowed: false,
      bruteForceProtected: true,
    });
    console.log('Realm created successfully');
  } catch (error: any) {
    if (error.response?.status === 409) {
      console.log('Realm already exists');
    } else {
      throw error;
    }
  }
  
  // Switch to the new realm
  kcAdminClient.setConfig({ realmName: REALM_NAME });
}

async function createClient() {
  console.log(`Creating client: ${CLIENT_ID}...`);
  
  try {
    const client = await kcAdminClient.clients.create({
      clientId: CLIENT_ID,
      enabled: true,
      publicClient: false,
      bearerOnly: true,
      standardFlowEnabled: true,
      directAccessGrantsEnabled: true,
      serviceAccountsEnabled: false,
      protocol: 'openid-connect',
      redirectUris: ['http://localhost:3000/*', 'http://localhost:4200/*'],
      webOrigins: ['http://localhost:3000', 'http://localhost:4200'],
      attributes: {
        'access.token.lifespan': '1800',
      },
    });
    console.log('Client created successfully');
    return client.id;
  } catch (error: any) {
    if (error.response?.status === 409) {
      console.log('Client already exists');
      const clients = await kcAdminClient.clients.find({ clientId: CLIENT_ID });
      return clients[0]?.id;
    } else {
      throw error;
    }
  }
}

async function createRoles() {
  console.log('Creating roles...');
  
  const roles = [
    { name: 'tenant-admin', description: 'Full tenant access' },
    { name: 'tenant-manager', description: 'Manage subscriptions and customers' },
    { name: 'tenant-viewer', description: 'Read-only access' },
    { name: 'tenant-billing', description: 'Billing and financial access' },
    { name: 'tenant-support', description: 'Customer support operations' },
    { name: 'tenant-developer', description: 'API access and integrations' },
  ];
  
  for (const role of roles) {
    try {
      await kcAdminClient.roles.create({
        name: role.name,
        description: role.description,
      });
      console.log(`Role created: ${role.name}`);
    } catch (error: any) {
      if (error.response?.status === 409) {
        console.log(`Role already exists: ${role.name}`);
      } else {
        throw error;
      }
    }
  }
}

async function createTestUsers() {
  console.log('Creating test users...');
  
  const users = [
    {
      username: 'admin@habib.cloud',
      email: 'admin@habib.cloud',
      firstName: 'Admin',
      lastName: 'User',
      password: 'Admin123!',
      roles: ['tenant-admin'],
      userType: 'admin',
    },
    {
      username: 'manager@habib.cloud',
      email: 'manager@habib.cloud',
      firstName: 'Manager',
      lastName: 'User',
      password: 'Manager123!',
      roles: ['tenant-manager'],
      userType: 'manager',
    },
    {
      username: 'viewer@habib.cloud',
      email: 'viewer@habib.cloud',
      firstName: 'Viewer',
      lastName: 'User',
      password: 'Viewer123!',
      roles: ['tenant-viewer'],
      userType: 'viewer',
    },
    {
      username: 'billing@habib.cloud',
      email: 'billing@habib.cloud',
      firstName: 'Billing',
      lastName: 'User',
      password: 'Billing123!',
      roles: ['tenant-billing'],
      userType: 'billing',
    },
  ];
  
  const testTenantResult = await pool.query(
    `SELECT id FROM tenants WHERE subdomain = 'test' LIMIT 1`
  );
  
  const testTenantId = testTenantResult.rows[0]?.id;
  if (!testTenantId) {
    console.warn('Test tenant not found. Run seed-data script first.');
    return;
  }
  
  for (const user of users) {
    try {
      // Create user in Keycloak
      const userId = await kcAdminClient.users.create({
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        enabled: true,
        emailVerified: true,
      });
      
      console.log(`User created: ${user.username} (ID: ${userId.id})`);
      
      // Set password
      await kcAdminClient.users.resetPassword({
        id: userId.id,
        credential: {
          temporary: false,
          type: 'password',
          value: user.password,
        },
      });
      
      // Assign roles
      const rolesToAssign = await Promise.all(
        user.roles.map(roleName => 
          kcAdminClient.roles.findOneByName({ name: roleName })
        )
      );
      
      await kcAdminClient.users.addRealmRoleMappings({
        id: userId.id,
        roles: rolesToAssign.filter(r => r).map(role => ({
          id: role!.id!,
          name: role!.name!,
        })),
      });
      
      // Map user to tenant in database
      await pool.query(
        `INSERT INTO tenant_users (tenant_id, keycloak_user_id, user_type, active, created_by)
         VALUES ($1, $2, $3, true, 'system')
         ON CONFLICT DO NOTHING`,
        [testTenantId, userId.id, user.userType]
      );
      
      console.log(`User ${user.username} mapped to test tenant with type: ${user.userType}`);
    } catch (error: any) {
      if (error.response?.status === 409) {
        console.log(`User already exists: ${user.username}`);
      } else {
        console.error(`Error creating user ${user.username}:`, error.message);
      }
    }
  }
}

async function main() {
  try {
    console.log('Starting Keycloak setup...');
    
    await authenticateAdmin();
    await createRealm();
    await createClient();
    await createRoles();
    await createTestUsers();
    
    console.log('\n===========================================');
    console.log('Keycloak setup completed successfully!');
    console.log('===========================================');
    console.log('\nTest Users Created:');
    console.log('1. admin@habib.cloud / Admin123! (Admin)');
    console.log('2. manager@habib.cloud / Manager123! (Manager)');
    console.log('3. viewer@habib.cloud / Viewer123! (Viewer)');
    console.log('4. billing@habib.cloud / Billing123! (Billing)');
    console.log('\nKeycloak URL:', process.env.KEYCLOAK_URL);
    console.log('Realm:', REALM_NAME);
    console.log('Client ID:', CLIENT_ID);
    console.log('===========================================\n');
  } catch (error) {
    console.error('Error setting up Keycloak:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

main();

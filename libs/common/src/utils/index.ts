export function generateInvoiceNumber(
  tenantId: number,
  environmentId: number,
  sequence: number,
): string {
  const paddedSequence = sequence.toString().padStart(8, '0');
  return `INV-${tenantId}-${environmentId}-${paddedSequence}`;
}

export function generateReferenceId(): string {
  return `ref_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

export function calculatePagination(page: number, limit: number, total: number) {
  const totalPages = Math.ceil(total / limit);
  const hasNext = page < totalPages;
  const hasPrevious = page > 1;

  return {
    page,
    limit,
    total,
    totalPages,
    hasNext,
    hasPrevious,
  };
}

export function softDeleteFilter() {
  return { deletedAt: null };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

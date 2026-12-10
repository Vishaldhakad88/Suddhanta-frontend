import { UserRole } from '../types';

export function formatINR(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateTime(date: string | Date | undefined | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(date: string | Date | undefined | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function buildWhatsAppInvoiceUrl(params: {
  phone?: string;
  invoiceNumber: string;
  customerName: string;
  totalAmount: number;
  items: Array<{ productName: string; quantity: number; totalAmount: number }>;
}): string {
  const lines = [
    `*SUDDHANTA DAIRY - INVOICE ${params.invoiceNumber}*`,
    `Customer: ${params.customerName}`,
    ...params.items.map((i) => `• ${i.productName} x ${i.quantity} = ₹${i.totalAmount.toFixed(2)}`),
    `*Total: ₹${params.totalAmount.toFixed(2)}*`,
    `Thank you for choosing Suddhanta Dairy!`,
  ];
  const text = encodeURIComponent(lines.join('\n'));
  const cleanPhone = (params.phone || '').replace(/\D/g, '');
  if (cleanPhone.length === 10) {
    return `https://wa.me/91${cleanPhone}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

export function getHomeRouteForRole(role?: UserRole | null): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return '/admin';
    case 'PLANT_ADMIN':
    case 'PLANT_STAFF':
      return '/plant';
    case 'SHOP_ADMIN':
    case 'SHOP_STAFF':
      return '/shop';
    case 'DELIVERY_BOY':
      return '/delivery';
    case 'CUSTOMER':
    default:
      return '/';
  }
}

export type UserRole =
  | 'SUPER_ADMIN'
  | 'PLANT_ADMIN'
  | 'PLANT_STAFF'
  | 'SHOP_ADMIN'
  | 'SHOP_STAFF'
  | 'DELIVERY_BOY'
  | 'CUSTOMER';

export interface AuthUser {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  plantId: string | null;
  shopId: string | null;
  customerId: string | null;
  plant?: { _id: string; name: string; code: string; city?: string } | null;
  shop?: { _id: string; name: string; code: string; city?: string; upiId?: string } | null;
}

export interface Plant {
  _id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  capacityLitresPerDay: number;
  managerName: string;
  isActive: boolean;
}

export interface Shop {
  _id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  linkedPlantId?: { _id: string; name: string; code: string } | string | null;
  upiId: string;
  isActive: boolean;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  _id: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: { _id: string; name: string; slug: string } | string;
  description: string;
  images: string[];
  unit: string;
  packSize: number;
  purchasePrice: number;
  defaultSellingPrice: number;
  effectiveSellingPrice?: number;
  sellingPrice?: number;
  availableStock?: number;
  shopPrices?: { shopId: string; sellingPrice: number }[];
  taxRate: number;
  minStock: number;
  shelfLifeDays: number;
  sectionTag: string;
  isFeatured: boolean;
  isActive: boolean;
}

export interface BusinessSettings {
  companyName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  gstNumber: string;
  taxEnabled: boolean;
  defaultTaxRate: number;
  defaultDeliveryCharge: number;
  minOrderAmount: number;
  freeDeliveryThreshold: number;
  upiId: string;
  upiDisplayName: string;
  upiQrNote: string;
  invoicePrefix: string;
  invoiceFooter: string;
  businessOpenTime: string;
  businessCloseTime: string;
  lowStockThresholdDefault: number;
  expiryAlertDays: number;
  integrations?: {
    cloudinaryConfigured: boolean;
    paymentGatewayConfigured: boolean;
  };
}

export interface Order {
  _id: string;
  orderNumber: string;
  customerId: { _id: string; name: string; phone: string; email?: string } | string;
  assignedShopId?: { _id: string; name: string; code: string; address?: string; phone?: string; upiId?: string } | string | null;
  fulfillmentType: 'DELIVERY' | 'PICKUP';
  deliveryAddressSnapshot?: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  } | null;
  subtotal: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: 'COD' | 'UPI';
  paymentStatus: string;
  orderStatus: string;
  pickupOtp?: string | null;
  deliveryOtp?: string | null;
  deliveryBoyId?: { _id: string; name: string; phone: string } | string | null;
  items?: Array<{
    _id: string;
    productId: string;
    productName: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
  }>;
  assignmentHistory?: Array<{
    _id: string;
    shopId: { _id: string; name: string; code: string };
    status: string;
    rejectionReason: string;
    assignedAt: string;
  }>;
  createdAt: string;
}

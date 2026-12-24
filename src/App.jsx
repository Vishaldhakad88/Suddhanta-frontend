import { Activity, BarChart3, BookOpen, Building2, CalendarDays, ClipboardList, Droplets, Factory, Landmark, LayoutDashboard, Package, Receipt, Settings, Shield, ShoppingBag, ShoppingCart, Store, Truck, Users, Wallet, } from 'lucide-react';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLoader } from './components/ui/AppLoader';
import { ToastContainer } from './components/ui/ToastContainer';
import { DashboardLayout } from './layouts/DashboardLayout';
import { StorefrontLayout } from './layouts/StorefrontLayout';
import { AdminCatalogPage } from './pages/admin/AdminCatalogPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLocationsPage } from './pages/admin/AdminLocationsPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsAndLogsPage } from './pages/admin/AdminSettingsAndLogsPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { CartPage } from './pages/customer/CartPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { CustomerAccountPage } from './pages/customer/CustomerAccountPage';
import { HomePage } from './pages/customer/HomePage';
import { AboutPage, ContactPage, OurPlantsPage, OurShopsPage, PrivacyPolicyPage, TermsPage, } from './pages/customer/InfoPages';
import { ProductDetailPage } from './pages/customer/ProductDetailPage';
import { ProductsPage } from './pages/customer/ProductsPage';
import { DeliveryDashboardPage } from './pages/delivery/DeliveryDashboardPage';
import { MilkProcurementPage } from './pages/plant/MilkProcurementPage';
import { PlantDashboardPage } from './pages/plant/PlantDashboardPage';
import { ProductionPage } from './pages/plant/ProductionPage';
import { PurchasesPage } from './pages/plant/PurchasesPage';
import { PosBillingPage } from './pages/pos/PosBillingPage';
import { CustomerLedgerPage } from './pages/shared/CustomerLedgerPage';
import { EventOrdersPage } from './pages/shared/EventOrdersPage';
import { GalaAndExpensesPage } from './pages/shared/GalaAndExpensesPage';
import { InventoryPage } from './pages/shared/InventoryPage';
import { StaffManagementPage } from './pages/shared/StaffManagementPage';
import { TransfersPage } from './pages/shared/TransfersPage';
import { CounterSalesPage } from './pages/shop/CounterSalesPage';
import { ShopCatalogPage } from './pages/shop/ShopCatalogPage';
import { ShopDashboardPage } from './pages/shop/ShopDashboardPage';
import { ShopOrdersPage } from './pages/shop/ShopOrdersPage';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { fetchCurrentUser } from './store/authSlice';
import { useAppDispatch, useAppSelector } from './store/store';
import { syncExistingPushSubscription } from './utils/pushNotifications';
const ADMIN_NAV = [
    { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4"/>, end: true },
    { to: '/admin/orders', label: 'Online Orders & Queue', icon: <ClipboardList className="h-4 w-4"/> },
    { to: '/admin/events', label: 'Party / Event Orders', icon: <CalendarDays className="h-4 w-4"/> },
    { to: '/admin/locations', label: 'Plants & Shops', icon: <Building2 className="h-4 w-4"/> },
    { to: '/admin/catalog', label: 'Products & Categories', icon: <Package className="h-4 w-4"/> },
    { to: '/admin/milk', label: 'Milk Procurement', icon: <Droplets className="h-4 w-4"/> },
    { to: '/admin/production', label: 'Production', icon: <Factory className="h-4 w-4"/> },
    { to: '/admin/purchases', label: 'Purchases', icon: <ShoppingCart className="h-4 w-4"/> },
    { to: '/admin/inventory', label: 'Inventory', icon: <Activity className="h-4 w-4"/> },
    { to: '/admin/transfers', label: 'Stock Transfers', icon: <Truck className="h-4 w-4"/> },
    { to: '/admin/sales', label: 'Counter Sales', icon: <ShoppingBag className="h-4 w-4"/> },
    { to: '/admin/customers', label: 'Customer Ledger', icon: <BookOpen className="h-4 w-4"/> },
    { to: '/admin/gala', label: 'Cash & Online Gala', icon: <Landmark className="h-4 w-4"/> },
    { to: '/admin/expenses', label: 'Expenses', icon: <Receipt className="h-4 w-4"/> },
    { to: '/admin/reports', label: 'Reports & P&L', icon: <BarChart3 className="h-4 w-4"/> },
    { to: '/admin/staff', label: 'Staff & Users', icon: <Users className="h-4 w-4"/> },
    { to: '/admin/settings', label: 'Business Settings', icon: <Settings className="h-4 w-4"/> },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: <Shield className="h-4 w-4"/> },
];
const PLANT_NAV = [
    { to: '/plant', label: 'Plant Dashboard', icon: <LayoutDashboard className="h-4 w-4"/>, end: true },
    { to: '/plant/pos', label: 'POS Counter Sale', icon: <ShoppingBag className="h-4 w-4"/> },
    { to: '/plant/sales', label: 'Counter Sales', icon: <Receipt className="h-4 w-4"/> },
    { to: '/plant/orders', label: 'Online Orders & Pickup', icon: <ClipboardList className="h-4 w-4"/> },
    { to: '/plant/events', label: 'Party / Event Orders', icon: <CalendarDays className="h-4 w-4"/> },
    { to: '/plant/milk', label: 'Milk Procurement', icon: <Droplets className="h-4 w-4"/> },
    { to: '/plant/production', label: 'Production Batches', icon: <Factory className="h-4 w-4"/> },
    { to: '/plant/inventory', label: 'Finished Inventory', icon: <Package className="h-4 w-4"/> },
    { to: '/plant/customers', label: 'Customer Ledger', icon: <BookOpen className="h-4 w-4"/> },
    { to: '/plant/purchases', label: 'Purchases', icon: <ShoppingCart className="h-4 w-4"/> },
    { to: '/plant/transfers', label: 'Dispatch to Shops', icon: <Truck className="h-4 w-4"/> },
    { to: '/plant/gala', label: 'Plant Gala Ledger', icon: <Wallet className="h-4 w-4"/> },
    { to: '/plant/expenses', label: 'Plant Expenses', icon: <Receipt className="h-4 w-4"/> },
    { to: '/plant/staff', label: 'Plant Staff', icon: <Users className="h-4 w-4"/>, roles: ['PLANT_ADMIN'] },
];
const SHOP_NAV = [
    { to: '/shop', label: 'Shop Dashboard', icon: <LayoutDashboard className="h-4 w-4"/>, end: true },
    { to: '/pos', label: 'POS Counter Billing', icon: <ShoppingBag className="h-4 w-4"/> },
    { to: '/shop/milk', label: 'Milk Procurement', icon: <Droplets className="h-4 w-4"/> },
    { to: '/shop/production', label: 'Shop Production', icon: <Factory className="h-4 w-4"/> },
    { to: '/shop/orders', label: 'Online Orders & UPI', icon: <ClipboardList className="h-4 w-4"/> },
    { to: '/shop/events', label: 'Party / Event Orders', icon: <CalendarDays className="h-4 w-4"/> },
    { to: '/shop/sales', label: 'Counter Sales', icon: <Receipt className="h-4 w-4"/> },
    { to: '/shop/transfers', label: 'Stock Receiving', icon: <Truck className="h-4 w-4"/> },
    { to: '/shop/inventory', label: 'Shop Inventory', icon: <Package className="h-4 w-4"/> },
    { to: '/shop/catalog', label: 'Price Overrides', icon: <Store className="h-4 w-4"/> },
    { to: '/shop/customers', label: 'Customer Ledger', icon: <BookOpen className="h-4 w-4"/> },
    { to: '/shop/gala', label: 'Cash & Online Gala', icon: <Landmark className="h-4 w-4"/> },
    { to: '/shop/expenses', label: 'Shop Expenses', icon: <Wallet className="h-4 w-4"/> },
    { to: '/shop/purchases', label: 'Shop Purchases', icon: <ShoppingCart className="h-4 w-4"/> },
    { to: '/shop/reports', label: 'Sales Reports', icon: <BarChart3 className="h-4 w-4"/>, roles: ['SHOP_ADMIN'] },
    { to: '/shop/staff', label: 'Shop Staff & Delivery', icon: <Users className="h-4 w-4"/>, roles: ['SHOP_ADMIN'] },
];
const DELIVERY_NAV = [
    { to: '/delivery', label: 'My Deliveries', icon: <Truck className="h-4 w-4"/>, end: true },
];
export function App() {
    const dispatch = useAppDispatch();
    const { user } = useAppSelector((s) => s.auth);
    useEffect(() => {
        dispatch(fetchCurrentUser());
    }, [dispatch]);
    useEffect(() => {
        if (user) {
            syncExistingPushSubscription();
        }
    }, [user]);
    return (<BrowserRouter>
      <AppLoader />
      <ToastContainer />
      <Routes>
        {/* Auth */}
        <Route path="/login" element={<LoginPage />}/>
        <Route path="/register" element={<RegisterPage />}/>
        <Route path="/forgot-password" element={<ForgotPasswordPage />}/>

        {/* Customer E-commerce Website */}
        <Route path="/" element={<StorefrontLayout><HomePage /></StorefrontLayout>}/>
        <Route path="/products" element={<StorefrontLayout><ProductsPage /></StorefrontLayout>}/>
        <Route path="/products/:id" element={<StorefrontLayout><ProductDetailPage /></StorefrontLayout>}/>
        <Route path="/cart" element={<StorefrontLayout><CartPage /></StorefrontLayout>}/>
        <Route path="/checkout" element={<StorefrontLayout><CheckoutPage /></StorefrontLayout>}/>
        <Route path="/about" element={<StorefrontLayout><AboutPage /></StorefrontLayout>}/>
        <Route path="/plants" element={<StorefrontLayout><OurPlantsPage /></StorefrontLayout>}/>
        <Route path="/shops" element={<StorefrontLayout><OurShopsPage /></StorefrontLayout>}/>
        <Route path="/contact" element={<StorefrontLayout><ContactPage /></StorefrontLayout>}/>
        <Route path="/privacy-policy" element={<StorefrontLayout><PrivacyPolicyPage /></StorefrontLayout>}/>
        <Route path="/terms" element={<StorefrontLayout><TermsPage /></StorefrontLayout>}/>
        <Route path="/account" element={<ProtectedRoute allowedRoles={['CUSTOMER']}>
              <StorefrontLayout><CustomerAccountPage /></StorefrontLayout>
            </ProtectedRoute>}/>

        {/* Super Admin Panel */}
        <Route path="/admin" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Super Admin Control Center" subtitle="Central Multi-Plant & Multi-Shop ERP" navItems={ADMIN_NAV}>
                <AdminDashboardPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/orders" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Online Order Management" subtitle="Unassigned Queue & Manual Shop Assignment" navItems={ADMIN_NAV}>
                <AdminOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/locations" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Plants & Shops" subtitle="Create locations & inspect shop dashboards" navItems={ADMIN_NAV}>
                <AdminLocationsPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/catalog" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Product Master & Categories" navItems={ADMIN_NAV}>
                <AdminCatalogPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/milk" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Milk Procurement" navItems={ADMIN_NAV}>
                <MilkProcurementPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/production" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Production Management" navItems={ADMIN_NAV}>
                <ProductionPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/purchases" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Purchase Management" navItems={ADMIN_NAV}>
                <PurchasesPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/inventory" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Organization Inventory" navItems={ADMIN_NAV}>
                <InventoryPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/transfers" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Stock Transfers" navItems={ADMIN_NAV}>
                <TransfersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/sales" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="All Counter Sales" navItems={ADMIN_NAV}>
                <CounterSalesPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/customers" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Customer Ledger & Credit" navItems={ADMIN_NAV}>
                <CustomerLedgerPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/events" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Party & Wedding Event Orders" navItems={ADMIN_NAV}>
                <EventOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/gala" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Cash & Online Gala" navItems={ADMIN_NAV}>
                <GalaAndExpensesPage initialTab="gala"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/expenses" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Expenses Management" navItems={ADMIN_NAV}>
                <GalaAndExpensesPage initialTab="expenses"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Reports & Profit/Loss Analytics" navItems={ADMIN_NAV}>
                <AdminReportsPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/staff" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Staff & User Management" navItems={ADMIN_NAV}>
                <StaffManagementPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Business Settings" navItems={ADMIN_NAV}>
                <AdminSettingsAndLogsPage key="settings" initialTab="settings"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/admin/audit-logs" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <DashboardLayout title="Security Audit Logs" navItems={ADMIN_NAV}>
                <AdminSettingsAndLogsPage key="logs" initialTab="logs"/>
              </DashboardLayout>
            </ProtectedRoute>}/>

        {/* Plant Panel */}
        <Route path="/plant" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Operations Dashboard" navItems={PLANT_NAV}>
                <PlantDashboardPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/pos" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant POS Counter Billing" subtitle="Sell directly to walk-in & credit customers from plant stock" navItems={PLANT_NAV}>
                <PosBillingPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/sales" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Counter Sales & Invoices" navItems={PLANT_NAV}>
                <CounterSalesPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/customers" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Customer Monthly Ledger" navItems={PLANT_NAV}>
                <CustomerLedgerPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/events" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Party & Wedding Event Orders" navItems={PLANT_NAV}>
                <EventOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/orders" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Online Orders, Pickup & UPI Verification" navItems={PLANT_NAV}>
                <ShopOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/milk" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Milk Procurement" navItems={PLANT_NAV}>
                <MilkProcurementPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/production" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Production Batches" navItems={PLANT_NAV}>
                <ProductionPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/inventory" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Inventory" navItems={PLANT_NAV}>
                <InventoryPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/purchases" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Purchases" navItems={PLANT_NAV}>
                <PurchasesPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/transfers" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Dispatch to Shops" navItems={PLANT_NAV}>
                <TransfersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/gala" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Cash & Online Gala" navItems={PLANT_NAV}>
                <GalaAndExpensesPage initialTab="gala"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/expenses" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN', 'PLANT_STAFF']}>
              <DashboardLayout title="Plant Expenses" navItems={PLANT_NAV}>
                <GalaAndExpensesPage initialTab="expenses"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/plant/staff" element={<ProtectedRoute allowedRoles={['PLANT_ADMIN']}>
              <DashboardLayout title="Plant Staff" navItems={PLANT_NAV}>
                <StaffManagementPage />
              </DashboardLayout>
            </ProtectedRoute>}/>

        {/* Shop Panel & POS */}
        <Route path="/pos" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="POS Counter Billing" subtitle="Touch-screen optimized fast checkout" navItems={SHOP_NAV}>
                <PosBillingPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Dashboard" navItems={SHOP_NAV}>
                <ShopDashboardPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/milk" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Farmer Milk Procurement" subtitle="Fat-based farmer milk collection & hisaab ledger" navItems={SHOP_NAV}>
                <MilkProcurementPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/production" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Product Production" subtitle="Convert farmer milk into Dahi, Paneer, Ghee & Sweets" navItems={SHOP_NAV}>
                <ProductionPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/orders" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Online Orders, Delivery, Pickup & UPI" navItems={SHOP_NAV}>
                <ShopOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/sales" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Counter Sales & Invoices" navItems={SHOP_NAV}>
                <CounterSalesPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/transfers" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Incoming Stock Receiving" navItems={SHOP_NAV}>
                <TransfersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/inventory" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Inventory" navItems={SHOP_NAV}>
                <InventoryPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/catalog" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Product Catalogue" navItems={SHOP_NAV}>
                <ShopCatalogPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/customers" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Customer Monthly Ledger" navItems={SHOP_NAV}>
                <CustomerLedgerPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/events" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Party & Wedding Event Orders" navItems={SHOP_NAV}>
                <EventOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/gala" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Cash & Online Gala" navItems={SHOP_NAV}>
                <GalaAndExpensesPage initialTab="gala"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/expenses" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Expenses" navItems={SHOP_NAV}>
                <GalaAndExpensesPage initialTab="expenses"/>
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/purchases" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN', 'SHOP_STAFF']}>
              <DashboardLayout title="Shop Purchases" navItems={SHOP_NAV}>
                <PurchasesPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/reports" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN']}>
              <DashboardLayout title="Shop Sales Reports" navItems={SHOP_NAV}>
                <AdminReportsPage />
              </DashboardLayout>
            </ProtectedRoute>}/>
        <Route path="/shop/staff" element={<ProtectedRoute allowedRoles={['SHOP_ADMIN']}>
              <DashboardLayout title="Shop Staff & Delivery Boys" navItems={SHOP_NAV}>
                <StaffManagementPage />
              </DashboardLayout>
            </ProtectedRoute>}/>

        {/* Delivery Boy Panel */}
        <Route path="/delivery" element={<ProtectedRoute allowedRoles={['DELIVERY_BOY']}>
              <DashboardLayout title="Delivery Executive Panel" navItems={DELIVERY_NAV}>
                <DeliveryDashboardPage />
              </DashboardLayout>
            </ProtectedRoute>}/>

        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </BrowserRouter>);
}
export default App;

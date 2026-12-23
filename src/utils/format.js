export function formatINR(amount) {
    const num = Number(amount || 0);
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
    }).format(num);
}
export function formatDateTime(date) {
    if (!date)
        return '-';
    return new Date(date).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}
export function formatDate(date) {
    if (!date)
        return '-';
    return new Date(date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}
export function buildWhatsAppInvoiceUrl(params) {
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
    if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) {
        return `https://wa.me/${cleanPhone}?text=${text}`;
    }
    return `https://wa.me/?text=${text}`;
}
export function buildWhatsAppLedgerUrl(params) {
    const entries = Array.isArray(params.entries) ? params.entries : [];
    const productSummary = Array.isArray(params.productSummary) ? params.productSummary : [];
    const recentEntries = entries.slice(0, 12).reverse();
    const productLines = productSummary.length
        ? productSummary.slice(0, 8).map((p) => `• ${p.productName}: ${p.totalQuantity} ${p.unit} (₹${Number(p.totalAmount || 0).toFixed(2)})`)
        : [];
    const historyLines = recentEntries.length
        ? recentEntries.map((e) => {
            const dt = formatDate(e.createdAt);
            const amtLabel = e.debitAmount > 0
                ? `+Credit ₹${Number(e.debitAmount).toFixed(2)}`
                : `-Paid ₹${Number(e.creditAmount || 0).toFixed(2)}`;
            const itemDetail = e.itemsSummaryText ? ` [${e.itemsSummaryText}]` : '';
            const notePart = e.note ? ` (${e.note})` : '';
            const bal = Number(e.balanceAfter || 0);
            const balLabel = bal < 0 ? `₹${Math.abs(bal).toFixed(2)} Adv` : bal > 0 ? `₹${bal.toFixed(2)} Due` : '₹0';
            return `• ${dt}: ${amtLabel}${itemDetail || notePart} | Bal: ${balLabel}`;
        })
        : ['• No previous ledger entries found.'];
    const netBal = Number(params.outstanding || 0);
    const balanceHeaderLine = netBal < 0
        ? `*Remaining Advance (Pre-Paid): ₹${Math.abs(netBal).toFixed(2)}*`
        : `*Net Payable (Due): ₹${netBal.toFixed(2)}*`;
    const closingLine = netBal < 0
        ? `You have ₹${Math.abs(netBal).toFixed(2)} advance balance. Thank you!`
        : netBal > 0
            ? `Please settle your pending due of ₹${netBal.toFixed(2)}. Thank you!`
            : `Your account balance is clear. Thank you!`;
    const lines = [
        `*SUDDHANTA DAIRY - CUSTOMER STATEMENT*`,
        ...(params.shopName ? [`Center: ${params.shopName}`] : []),
        `Customer: ${params.customerName}`,
        `--------------------------`,
        `Total Ledger Purchases: ₹${Number(params.totalPurchase || 0).toFixed(2)}`,
        `Total Paid / Advance: ₹${Number(params.totalPaid || 0).toFixed(2)}`,
        balanceHeaderLine,
        ...(productLines.length ? [`--------------------------`, `*Products Purchased:*`, ...productLines] : []),
        `--------------------------`,
        `*Recent Ledger History${entries.length > 12 ? ` (Last 12 of ${entries.length})` : ''}:*`,
        ...historyLines,
        `--------------------------`,
        closingLine,
    ];
    const text = encodeURIComponent(lines.join('\n'));
    const cleanPhone = (params.phone || '').replace(/\D/g, '');
    if (cleanPhone.length === 10) {
        return `https://wa.me/91${cleanPhone}?text=${text}`;
    }
    if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) {
        return `https://wa.me/${cleanPhone}?text=${text}`;
    }
    return `https://wa.me/?text=${text}`;
}
export function resolveAssetUrl(url) {
    if (!url)
        return '';
    if (url.startsWith('/uploads/')) {
        const apiUrl = import.meta.env.VITE_API_URL || 'https://suddhanta.onrender.com/api/v1';
        if (apiUrl.startsWith('http')) {
            return `${apiUrl.replace(/\/api\/v1\/?$/, '')}${url}`;
        }
    }
    return url;
}
export function getHomeRouteForRole(role) {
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

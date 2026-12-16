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
    return `https://wa.me/?text=${text}`;
}
export function buildWhatsAppLedgerUrl(params) {
    const entries = Array.isArray(params.entries) ? params.entries : [];
    const recentEntries = entries.slice(-12);
    const historyLines = recentEntries.length
        ? recentEntries.map((e) => {
            const dt = formatDate(e.createdAt);
            const amtLabel = e.debitAmount > 0
                ? `+Udhar ₹${Number(e.debitAmount).toFixed(2)}`
                : `-Jama ₹${Number(e.creditAmount || 0).toFixed(2)}`;
            const notePart = e.note ? ` (${e.note})` : '';
            return `• ${dt}: ${amtLabel}${notePart} | Bal: ₹${Number(e.balanceAfter || 0).toFixed(2)}`;
        })
        : ['• Koi purani entry nahi hai.'];
    const lines = [
        `*SUDDHANTA DAIRY - UDHAAR STATEMENT*`,
        ...(params.shopName ? [`Shop: ${params.shopName}`] : []),
        `Customer: ${params.customerName}`,
        `--------------------------`,
        `Total Kharidari: ₹${Number(params.totalPurchase || 0).toFixed(2)}`,
        `Total Jama (Paid): ₹${Number(params.totalPaid || 0).toFixed(2)}`,
        `*Baaki Udhar (Due): ₹${Number(params.outstanding || 0).toFixed(2)}*`,
        `--------------------------`,
        `*Purani History${entries.length > 12 ? ` (Last 12 of ${entries.length})` : ''}:*`,
        ...historyLines,
        `--------------------------`,
        `Kripya baaki rashi ₹${Number(params.outstanding || 0).toFixed(2)} jama karwane ki kripa karein. Dhanyawad!`,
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

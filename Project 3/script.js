/* =============================================
   MENU DATA
   ============================================= */
const menuData = {
    1: { id: 1, name: 'Avocado Bruschetta', price: 1200, category: 'appetizer' },
    2: { id: 2, name: 'Garlic Shrimp Scampi', price: 1400, category: 'appetizer' },
    3: { id: 3, name: 'Artisan Cheese Board', price: 1000, category: 'appetizer' },
    4: { id: 4, name: 'Grilled Ribeye Steak', price: 2800, category: 'main' },
    5: { id: 5, name: 'Pan-Seared Salmon', price: 2400, category: 'main' },
    6: { id: 6, name: 'Truffle Mushroom Pasta', price: 2000, category: 'main' },
    7: { id: 7, name: 'Black Bean Tacos', price: 2200, category: 'main' },
    8: { id: 8, name: 'Molten Lava Cake', price: 1000, category: 'dessert' },
    9: { id: 9, name: 'Apple Crumble', price: 900, category: 'dessert' },
    10: { id: 10, name: 'Artisan Gelato Trio', price: 800, category: 'dessert' },
};

/* =============================================
   STATE
   ============================================= */
const state = {
    cart: {}, // { id: { id, name, price, quantity } }
    totalOrders: 0,
    isDarkMode: true,
    isCartOpen: false,
};

/* =============================================
   DOM REFS
   ============================================= */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const dom = {
    themeToggle: $('.js-theme-toggle'),
    themeIcon: $('.theme-icon'),
    cartToggle: $('#cartToggle'),
    cartClose: $('#cartClose'),
    cartOverlay: $('#cartOverlay'),
    cartSidebar: $('#cartSidebar'),
    cartItems: $('#cartItems'),
    cartBody: $('#cartBody'),
    cartTotalPrice: $('#cartTotalPrice'),
    cartBadge: $('#cartBadge'),
    totalOrders: $('#totalOrders'),
    cartTotal: $('#cartTotal'),
    checkoutBtn: $('#checkoutBtn'),
    clearCartBtn: $('#clearCartBtn'),
    toastContainer: $('#toastContainer'),
    addButtons: $$('.js-add-to-cart'),
    body: document.body,
};

/* =============================================
   UTILITY: Format Currency (KES)
   ============================================= */
function formatKES(amount) {
    return `KES ${amount.toLocaleString('en-KE')}`;
}

/* =============================================
   THEME
   ============================================= */
function initTheme() {
    const saved = localStorage.getItem('theme');
    if (saved === 'light') {
        state.isDarkMode = false;
        dom.body.setAttribute('data-theme', 'light');
        dom.themeIcon.textContent = '☀️';
    } else {
        dom.body.removeAttribute('data-theme');
        dom.themeIcon.textContent = '🌙';
    }
}

dom.themeToggle.addEventListener('click', () => {
    state.isDarkMode = !state.isDarkMode;
    if (state.isDarkMode) {
        dom.body.removeAttribute('data-theme');
        dom.themeIcon.textContent = '🌙';
        localStorage.setItem('theme', 'dark');
    } else {
        dom.body.setAttribute('data-theme', 'light');
        dom.themeIcon.textContent = '☀️';
        localStorage.setItem('theme', 'light');
    }
});

/* =============================================
   CART
   ============================================= */
function toggleCart() {
    state.isCartOpen = !state.isCartOpen;
    dom.cartSidebar.classList.toggle('open', state.isCartOpen);
    dom.cartOverlay.classList.toggle('open', state.isCartOpen);
    document.body.style.overflow = state.isCartOpen ? 'hidden' : '';
}

dom.cartToggle.addEventListener('click', toggleCart);
dom.cartClose.addEventListener('click', toggleCart);
dom.cartOverlay.addEventListener('click', toggleCart);

// Close cart with Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.isCartOpen) toggleCart();
});

/* =============================================
   TOAST NOTIFICATIONS
   ============================================= */
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${type === 'success' ? '✅' : '⚠️'}</span>
        <span class="toast-message">${message}</span>
    `;
    dom.toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('show');
    });

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/* =============================================
   CART OPERATIONS
   ============================================= */
function addToCart(id) {
    const item = menuData[id];
    if (!item) return;

    if (state.cart[id]) {
        state.cart[id].quantity++;
    } else {
        state.cart[id] = {
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: 1,
        };
    }

    updateCartUI();
    showToast(`Added ${item.name} to cart! 🍽️`);

    const btn = document.querySelector(`.js-add-to-cart[data-id="${id}"]`);
    if (btn) {
        btn.classList.add('added');
        btn.textContent = '✓ Added';
        setTimeout(() => {
            btn.classList.remove('added');
            btn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Add
            `;
        }, 1500);
    }
}

function removeFromCart(id) {
    if (!state.cart[id]) return;
    state.cart[id].quantity--;
    if (state.cart[id].quantity <= 0) {
        delete state.cart[id];
    }
    updateCartUI();
}

function clearCart() {
    if (Object.keys(state.cart).length === 0) {
        showToast('Cart is already empty!', 'info');
        return;
    }
    state.cart = {};
    updateCartUI();
    showToast('Cart cleared! 🗑️', 'info');
}

function getCartTotal() {
    let total = 0;
    let count = 0;
    for (const id in state.cart) {
        const item = state.cart[id];
        total += item.price * item.quantity;
        count += item.quantity;
    }
    return { total, count };
}

/* =============================================
   RENDER CART
   ============================================= */
function renderCartItems() {
    const items = Object.values(state.cart);
    dom.cartItems.innerHTML = '';

    if (items.length === 0) {
        dom.cartItems.innerHTML = `
            <div class="cart-empty">
                <span class="empty-icon">🍽️</span>
                <p>Your cart is empty</p>
                <span class="empty-sub">Start adding dishes!</span>
            </div>
        `;
        return;
    }

    items.forEach((item) => {
        const li = document.createElement('li');
        li.innerHTML = `
            <div class="item-info">
                <span class="item-name">${item.name}</span>
                <span class="item-price">${formatKES(item.price)} each</span>
            </div>
            <div class="item-actions">
                <button class="qty-btn" data-action="decrease" data-id="${item.id}">−</button>
                <span class="item-qty">${item.quantity}</span>
                <button class="qty-btn" data-action="increase" data-id="${item.id}">+</button>
                <button class="remove-btn" data-id="${item.id}">✕</button>
            </div>
        `;
        dom.cartItems.appendChild(li);
    });

    dom.cartItems.querySelectorAll('.qty-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            const action = btn.dataset.action;
            if (action === 'increase') {
                addToCart(id);
            } else if (action === 'decrease') {
                removeFromCart(id);
            }
        });
    });

    dom.cartItems.querySelectorAll('.remove-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            delete state.cart[id];
            updateCartUI();
            showToast('Item removed from cart');
        });
    });
}

/* =============================================
   UPDATE UI
   ============================================= */
function updateCartUI() {
    const { total, count } = getCartTotal();

    dom.cartBadge.textContent = count;

    // ✅ Updated to use KES formatting
    dom.cartTotalPrice.textContent = formatKES(total);

    state.totalOrders = count;
    dom.totalOrders.textContent = state.totalOrders;

    // ✅ Updated to use KES formatting
    dom.cartTotal.textContent = formatKES(total);

    renderCartItems();
}

/* =============================================
   ADD TO CART BUTTONS
   ============================================= */
dom.addButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.id);
        addToCart(id);
    });
});

/* =============================================
   CHECKOUT
   ============================================= */
dom.checkoutBtn.addEventListener('click', () => {
    const { total, count } = getCartTotal();
    if (count === 0) {
        showToast('Your cart is empty! Add some dishes first.', 'info');
        return;
    }
    showToast(`🎉 Order placed! Total: ${formatKES(total)}. Thank you!`);
    state.cart = {};
    updateCartUI();
    setTimeout(() => toggleCart(), 1000);
});

/* =============================================
   CLEAR CART
   ============================================= */
dom.clearCartBtn.addEventListener('click', clearCart);

/* =============================================
   KEYBOARD SHORTCUTS
   ============================================= */
document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        toggleCart();
    }
});

/* =============================================
   CART COUNT ANIMATION
   ============================================= */
function animateBadge() {
    dom.cartBadge.style.transform = 'scale(1.3)';
    setTimeout(() => {
        dom.cartBadge.style.transform = 'scale(1)';
    }, 200);
}

const originalUpdate = updateCartUI;
updateCartUI = function() {
    originalUpdate();
    const { count } = getCartTotal();
    if (count > 0) animateBadge();
};

/* =============================================
   INIT
   ============================================= */
function init() {
    initTheme();
    updateCartUI();
    console.log('🍽️ Theo\'s Bistro menu loaded!');
    console.log('💡 Keyboard shortcut: Ctrl/Cmd + K to open cart');
    console.log('💰 All prices in Kenya Shillings (KES)');
}

init();
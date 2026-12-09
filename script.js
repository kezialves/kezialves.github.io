const FIREBASE_URL = "https://wishlist-da-kez-default-rtdb.firebaseio.com/"; 
const DEFAULT_IMAGE = "https://cdn-icons-png.flaticon.com/512/4213/4213958.png";
const ADMIN_PASSWORD = "1879"; 

let gifts = [];
let selectedGiftId = null;
let editingGiftId = null;
let currentImageBase64 = DEFAULT_IMAGE;
let isAdminAuthenticated = false;
let pendingGiftId = null;

// 1. CARREGAR DADOS DO FIREBASE
async function loadGifts() {
    if (FIREBASE_URL) {
        try {
            const res = await fetch(`${FIREBASE_URL}/gifts.json`);
            const data = await res.json();
            gifts = data ? Object.values(data) : [];
        } catch (err) {
            console.error("Erro ao carregar do Firebase:", err);
            gifts = JSON.parse(localStorage.getItem("estrela_gifts")) || [];
        }
    } else {
        gifts = JSON.parse(localStorage.getItem("estrela_gifts")) || [];
    }
    render();
}

// 2. SALVAR NO FIREBASE
async function syncDatabase() {
    localStorage.setItem("estrela_gifts", JSON.stringify(gifts));
    if (FIREBASE_URL) {
        const payload = {};
        gifts.forEach(g => payload[g.id] = g);
        await fetch(`${FIREBASE_URL}/gifts.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    }
}

// 3. NAVEGAÇÃO ENTRE TELAS
function showView(viewName) {
    const mainList = document.getElementById("main-list-container");
    const viewWishlist = document.getElementById("view-wishlist");
    const viewPurchased = document.getElementById("view-purchased");
    const viewForm = document.getElementById("view-form");
    const btnWishlist = document.getElementById("tab-wishlist");
    const btnPurchased = document.getElementById("tab-purchased");

    if (viewName === "form") {
        mainList.classList.add("hidden");
        viewForm.classList.remove("hidden");
        btnWishlist.classList.remove("active");
        btnPurchased.classList.remove("active");
        return;
    }

    viewForm.classList.add("hidden");
    mainList.classList.remove("hidden");

    if (viewName === "wishlist") {
        viewWishlist.classList.remove("hidden");
        viewPurchased.classList.add("hidden");
        btnWishlist.classList.add("active");
        btnPurchased.classList.remove("active");
    } else {
        viewWishlist.classList.add("hidden");
        viewPurchased.classList.remove("hidden");
        btnPurchased.classList.add("active");
        btnWishlist.classList.remove("active");
    }
}

// 4. AUTENTICAÇÃO E ABERTURA DO FORMULÁRIO
function openFormView(giftId = null) {
    if (!isAdminAuthenticated) {
        pendingGiftId = giftId;
        document.getElementById("admin-password-input").value = "";
        document.getElementById("auth-error-msg").classList.add("hidden");
        document.getElementById("auth-modal").classList.add("open");
        setTimeout(() => document.getElementById("admin-password-input").focus(), 100);
        return;
    }

    proceedToFormView(giftId);
}

function closeAuthModal() {
    document.getElementById("auth-modal").classList.remove("open");
    pendingGiftId = null;
}

function verifyAdminPassword() {
    const input = document.getElementById("admin-password-input").value;
    if (input === ADMIN_PASSWORD) {
        isAdminAuthenticated = true;
        const targetId = pendingGiftId;
        closeAuthModal();
        proceedToFormView(targetId);
    } else {
        document.getElementById("auth-error-msg").classList.remove("hidden");
    }
}

function proceedToFormView(giftId = null) {
    editingGiftId = giftId;
    const deleteBtn = document.getElementById("btn-delete-item");
    const reqMarks = document.querySelectorAll(".req-mark");
    const reqNote = document.querySelector(".required-note");

    if (giftId) {
        const gift = gifts.find(g => g.id === giftId);
        document.getElementById("field-name").value = gift.title || "";
        document.getElementById("field-store").value = gift.store || "";
        document.getElementById("field-link").value = gift.link || "";
        document.getElementById("field-priority").value = gift.priority || "Média";
        currentImageBase64 = gift.image || DEFAULT_IMAGE;
        document.getElementById("preview-img").src = currentImageBase64;

        deleteBtn.classList.remove("hidden");
        reqMarks.forEach(el => el.classList.add("hidden"));
        reqNote.classList.add("hidden");
    } else {
        document.getElementById("field-name").value = "";
        document.getElementById("field-store").value = "";
        document.getElementById("field-link").value = "";
        document.getElementById("field-priority").value = "Média";
        currentImageBase64 = DEFAULT_IMAGE;
        document.getElementById("preview-img").src = DEFAULT_IMAGE;

        deleteBtn.classList.add("hidden");
        reqMarks.forEach(el => el.classList.remove("hidden"));
        reqNote.classList.remove("hidden");
    }

    document.getElementById("file-input").value = "";
    showView("form");
}

// 5. REDIMENSIONAR E CONVERTER FOTO ESCOLHIDA PARA SALVAR NO BANCO
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement("canvas");
            const MAX_SIZE = 320;
            let width = img.width;
            let height = img.height;

            if (width > height && width > MAX_SIZE) {
                height *= MAX_SIZE / width;
                width = MAX_SIZE;
            } else if (height > MAX_SIZE) {
                width *= MAX_SIZE / height;
                height = MAX_SIZE;
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);

            currentImageBase64 = canvas.toDataURL("image/jpeg", 0.8);
            document.getElementById("preview-img").src = currentImageBase64;
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// 6. SALVAR FORMULÁRIO (Criar ou Atualizar)
async function saveItemForm() {
    const title = document.getElementById("field-name").value.trim();
    const store = document.getElementById("field-store").value.trim();
    const link = document.getElementById("field-link").value.trim();
    const priority = document.getElementById("field-priority").value;

    if (!title) {
        alert("Por favor, preencha o Nome do item.");
        return;
    }

    const saveBtn = document.getElementById("btn-save-item");
    saveBtn.textContent = "Salvando...";
    saveBtn.disabled = true;

    if (editingGiftId) {
        const index = gifts.findIndex(g => g.id === editingGiftId);
        if (index !== -1) {
            gifts[index] = {
                ...gifts[index],
                title,
                store,
                link,
                priority,
                image: currentImageBase64
            };
        }
    } else {
        gifts.push({
            id: "gift-" + Date.now(),
            title,
            store,
            link,
            priority,
            image: currentImageBase64,
            purchased: false,
            buyer: ""
        });
    }

    await syncDatabase();
    saveBtn.textContent = "Salvar";
    saveBtn.disabled = false;

    render();
    showView("wishlist");
}

// 7. EXCLUIR ITEM
async function deleteCurrentItem() {
    if (!editingGiftId) return;
    if (!confirm("Tem certeza que deseja excluir este item da lista?")) return;

    gifts = gifts.filter(g => g.id !== editingGiftId);
    await syncDatabase();
    render();
    showView("wishlist");
}

// 8. RENDERIZAR CARDS
function render() {
    const wishlistGrid = document.getElementById("wishlist-grid");
    const purchasedGrid = document.getElementById("purchased-grid");

    const priorityOrder = { "Alta": 1, "Média": 2, "Baixa": 3 };
    const sortedGifts = [...gifts].sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

    const availableGifts = sortedGifts.filter(g => !g.purchased);
    const purchasedGifts = sortedGifts.filter(g => g.purchased);

    document.getElementById("count-available").textContent = availableGifts.length;
    document.getElementById("count-purchased").textContent = purchasedGifts.length;
    document.getElementById("stat-available").textContent = availableGifts.length;
    document.getElementById("stat-purchased").textContent = purchasedGifts.length;

    wishlistGrid.innerHTML = availableGifts.map(gift => `
        <div class="gift-card">
            <button class="btn-edit-card" title="Editar item" onclick="openFormView('${gift.id}')">✎</button>
            <span class="priority-badge priority-${(gift.priority || 'Média').toLowerCase()}">Prioridade ${gift.priority || 'Média'}</span>
            <img src="${gift.image || DEFAULT_IMAGE}" alt="${gift.title}" class="gift-img" />
            <div class="gift-title">${gift.title}</div>
            <div class="gift-store">${gift.store ? `Onde: ${gift.store}` : ''}</div>
            <div class="gift-actions">
                ${gift.link ? `<a href="${gift.link}" target="_blank" class="btn-link">Ver na loja ↗</a>` : ''}
                <button class="btn-buy" onclick="openBuyModal('${gift.id}')">Marcar como comprado</button>
            </div>
        </div>
    `).join("") + `
        <div class="gift-card add-card" onclick="openFormView()">
            <div class="plus-circle">+</div>
            <div class="gift-title">Adicionar item</div>
        </div>
    `;

    if (purchasedGifts.length === 0) {
        purchasedGrid.innerHTML = `
            <div class="empty-state">
                Nenhum presente foi marcado como comprado ainda. Volte para a <strong>Lista de Desejos</strong> para escolher um!
            </div>
        `;
    } else {
        purchasedGrid.innerHTML = purchasedGifts.map(gift => `
            <div class="gift-card purchased">
                <span class="purchased-tag">✓ Presente Garantido</span>
                <img src="${gift.image || DEFAULT_IMAGE}" alt="${gift.title}" class="gift-img" />
                <div class="gift-title">${gift.title}</div>
                <div class="buyer-name">${gift.buyer ? `Comprado por: ${gift.buyer}` : 'Comprado por um convidado'}</div>
                <div class="gift-actions">
                    <button class="btn-undo" onclick="undoPurchase('${gift.id}')">Desfazer compra</button>
                </div>
            </div>
        `).join("");
    }
}

// 9. MARCAR / DESFAZER COMPRA
function openBuyModal(id) {
    selectedGiftId = id;
    const gift = gifts.find(g => g.id === id);
    document.getElementById("modal-gift-name").textContent = `Você escolheu: "${gift.title}". Ele será movido para a página de presentes comprados.`;
    document.getElementById("buyer-input").value = "";
    document.getElementById("buy-modal").classList.add("open");
}

function closeBuyModal() {
    document.getElementById("buy-modal").classList.remove("open");
    selectedGiftId = null;
}

async function confirmPurchase() {
    if (!selectedGiftId) return;
    const buyerName = document.getElementById("buyer-input").value.trim();
    const gift = gifts.find(g => g.id === selectedGiftId);
    if (gift) {
        gift.purchased = true;
        gift.buyer = buyerName;
        await syncDatabase();
        render();
    }
    closeBuyModal();
}

async function undoPurchase(id) {
    const gift = gifts.find(g => g.id === id);
    if (gift) {
        gift.purchased = false;
        gift.buyer = "";
        await syncDatabase();
        render();
    }
}

loadGifts();

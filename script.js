import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, addDoc, deleteDoc, onSnapshot, collection, setLogLevel, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// GLOBAL VARIABLES
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : null;
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// DOM Elements
const userIdDisplay = document.getElementById('userIdDisplay');
const loadingMessage = document.getElementById('loadingMessage');
const itemList = document.getElementById('itemList');
const emptyState = document.getElementById('emptyState');
const addItemForm = document.getElementById('addItemForm');
const formMessage = document.getElementById('formMessage');
const itemCountDisplay = document.getElementById('itemCount');

let app, db, auth;
let userId = null;
let isAuthReady = false;

// Utility Functions
function getDaysRemaining(expiryDateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiryDate = new Date(expiryDateStr);
    expiryDate.setHours(0, 0, 0, 0);

    const diffTime = expiryDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function getAlertClass(days) {
    if (days < 0) return { text: 'Expired', color: 'bg-red-500/10 text-red-700 ring-red-500' };
    if (days <= 7) return { text: `${days} Days Left - URGENT`, color: 'bg-red-500/10 text-red-700 ring-red-500' };
    if (days <= 30) return { text: `${days} Days Left - Warning`, color: 'bg-yellow-500/10 text-yellow-700 ring-yellow-500' };
    return { text: `${days} Days Left`, color: 'bg-green-500/10 text-green-700 ring-green-500' };
}

// Firebase Init
async function initializeFirebase() {
    if (!firebaseConfig) return;

    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);

    setLogLevel('debug');

    if (initialAuthToken) {
        await signInWithCustomToken(auth, initialAuthToken);
    } else {
        await signInAnonymously(auth);
    }

    onAuthStateChanged(auth, (user) => {
        if (user) {
            userId = user.uid;
            userIdDisplay.textContent = userId;
            isAuthReady = true;
            setupRealtimeListener();
        }
    });
}

// Firestore
function getCollectionRef() {
    return collection(db, 'artifacts', appId, 'users', userId, 'expiry_items');
}

async function addItem(name, expiryDateStr) {
    if (!isAuthReady) return;

    await addDoc(getCollectionRef(), {
        name,
        expiryDate: expiryDateStr,
        addedAt: serverTimestamp(),
        userId
    });

    addItemForm.reset();
}

async function deleteItem(docId) {
    const itemDocRef = doc(db, 'artifacts', appId, 'users', userId, 'expiry_items', docId);
    await deleteDoc(itemDocRef);
}

function setupRealtimeListener() {
    onSnapshot(getCollectionRef(), (snapshot) => {
        const items = [];

        snapshot.forEach((doc) => {
            const data = doc.data();
            items.push({
                id: doc.id,
                name: data.name,
                expiryDate: data.expiryDate,
                daysRemaining: getDaysRemaining(data.expiryDate)
            });
        });

        items.sort((a, b) => a.daysRemaining - b.daysRemaining);
        renderItemList(items);
    });
}

// UI Render
function renderItemList(items) {
    itemList.innerHTML = '';
    itemCountDisplay.textContent = items.length;

    if (items.length === 0) {
        itemList.appendChild(emptyState);
        return;
    }

    items.forEach(item => {
        const { text, color } = getAlertClass(item.daysRemaining);

        const html = `
        <div class="alert-row flex justify-between p-3 my-2 rounded-lg ${color}">
            <div>
                <span>${item.name}</span>
                <br>
                <small>${item.expiryDate}</small>
            </div>
            <button data-id="${item.id}" class="delete-btn">❌</button>
        </div>
        `;

        itemList.insertAdjacentHTML('beforeend', html);
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            deleteItem(e.target.dataset.id);
        });
    });
}

// Event
addItemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addItem(itemName.value, expiryDate.value);
});

// Start
initializeFirebase();
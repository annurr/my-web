"use strict";
/**
 * @type {HTMLFormElement}
 */
const form = document.getElementById("sj-form");
/**
 * @type {HTMLInputElement}
 */
const address = document.getElementById("sj-address");
/**
 * @type {HTMLInputElement}
 */
const searchEngine = document.getElementById("sj-search-engine");
/**
 * @type {HTMLParagraphElement}
 */
const error = document.getElementById("sj-error");
/**
 * @type {HTMLPreElement}
 */
const errorCode = document.getElementById("sj-error-code");

// UI elements
const engineSelect = document.getElementById("engine-select");
const clearSearchBtn = document.getElementById("btn-clear-search");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");

const shortcutsGrid = document.getElementById("shortcuts-grid");
const historySection = document.getElementById("history-section");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("btn-clear-history");

const proxyToolbar = document.getElementById("proxy-toolbar");
const toolbarUrlForm = document.getElementById("toolbar-url-form");
const toolbarUrlInput = document.getElementById("toolbar-url-input");
const navBackBtn = document.getElementById("nav-back");
const navForwardBtn = document.getElementById("nav-forward");
const navReloadBtn = document.getElementById("nav-reload");
const navHomeBtn = document.getElementById("nav-home");
const navBookmarkBtn = document.getElementById("nav-bookmark");
const navHideBarBtn = document.getElementById("nav-hide-bar");
const showBarBtn = document.getElementById("btn-show-bar");

const settingsModal = document.getElementById("settings-modal");
const openSettingsBtn = document.getElementById("btn-settings");
const closeSettingsBtn = document.getElementById("btn-close-settings");
const customCloakInput = document.getElementById("custom-cloak-title");
const applyCloakBtn = document.getElementById("btn-apply-cloak");
const aboutBlankBtn = document.getElementById("btn-about-blank");
const modalAboutBlankBtn = document.getElementById("btn-modal-about-blank");

const bookmarkModal = document.getElementById("bookmark-modal");
const addBookmarkBtn = document.getElementById("btn-add-bookmark");
const closeBookmarkBtn = document.getElementById("btn-close-bookmark");
const cancelBookmarkBtn = document.getElementById("btn-cancel-bookmark");
const addBookmarkForm = document.getElementById("add-bookmark-form");
const bmNameInput = document.getElementById("bm-name");
const bmUrlInput = document.getElementById("bm-url");

const STORAGE_KEYS = {
	ENGINE: "sj_search_engine",
	BOOKMARKS: "sj_bookmarks",
	HISTORY: "sj_history",
	CLOAK_TITLE: "sj_cloak_title",
};

const DEFAULT_BOOKMARKS = [
	{ name: "DuckDuckGo", url: "https://duckduckgo.com" },
	{ name: "Wikipedia", url: "https://en.wikipedia.org" },
	{ name: "GitHub", url: "https://github.com" },
	{ name: "Hacker News", url: "https://news.ycombinator.com" },
];

let scramjet = null;
let scramjetInitPromise = null;
let connection = null;
let activeFrame = null;
let currentProxyUrl = "";
let navStack = [];
let navIndex = -1;
let isClosingFromPopstate = false;

const DEFAULT_TITLE = "MyWeb";

function setStatus(state, text) {
	statusDot.classList.remove("busy", "error");
	if (state === "busy") statusDot.classList.add("busy");
	if (state === "error") statusDot.classList.add("error");
	statusText.textContent = text;
}

function updateNavButtons() {
	navBackBtn.disabled = navIndex <= 0;
	navForwardBtn.disabled = navIndex < 0 || navIndex >= navStack.length - 1;
	navBackBtn.setAttribute("aria-disabled", String(navBackBtn.disabled));
	navForwardBtn.setAttribute("aria-disabled", String(navForwardBtn.disabled));
}

function storageGet(key) {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function storageSet(key, value) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// ignore storage errors (e.g., private browsing / quota exceeded)
	}
}

function storageRemove(key) {
	try {
		localStorage.removeItem(key);
	} catch {
		// ignore storage errors
	}
}

if (
	typeof $scramjetLoadController === "function" &&
	typeof BareMux !== "undefined"
) {
	try {
		const { ScramjetController } = $scramjetLoadController();

		scramjet = new ScramjetController({
			files: {
				wasm: "/scram/scramjet.wasm.wasm",
				all: "/scram/scramjet.all.js",
				sync: "/scram/scramjet.sync.js",
			},
		});

		scramjetInitPromise = Promise.resolve(scramjet.init()).catch((err) => {
			setStatus("error", "Init failed");
			error.textContent = "Failed to initialize Scramjet controller.";
			errorCode.textContent = err.toString();
			throw err;
		});
		connection = new BareMux.BareMuxConnection("/baremux/worker.js");
	} catch (err) {
		setStatus("error", "Init failed");
		error.textContent = "Failed to initialize Scramjet controller.";
		errorCode.textContent = err.toString();
	}
} else {
	setStatus("error", "Proxy scripts unavailable");
}

// --- Search Engine Persistence ---
function initSearchEngine() {
	const savedEngine = storageGet(STORAGE_KEYS.ENGINE);
	if (savedEngine) {
		const hasOption = Array.from(engineSelect.options).some(
			(opt) => opt.value === savedEngine
		);
		if (hasOption) {
			engineSelect.value = savedEngine;
			searchEngine.value = savedEngine;
		}
	}

	engineSelect.addEventListener("change", () => {
		searchEngine.value = engineSelect.value;
		storageSet(STORAGE_KEYS.ENGINE, engineSelect.value);
	});
}

// --- Clear Search Button ---
function updateClearButton() {
	clearSearchBtn.classList.toggle("hidden", address.value.length === 0);
}

address.addEventListener("input", updateClearButton);
clearSearchBtn.addEventListener("click", () => {
	address.value = "";
	updateClearButton();
	address.focus();
});

// --- Tab Cloak & Stealth Mode ---
function applyCloakTitle(title) {
	const clean = (title || "").trim() || DEFAULT_TITLE;
	document.title = clean;
	storageSet(STORAGE_KEYS.CLOAK_TITLE, clean);
	customCloakInput.value = clean === DEFAULT_TITLE ? "" : clean;
}

function initCloak() {
	const savedTitle = storageGet(STORAGE_KEYS.CLOAK_TITLE);
	if (savedTitle) {
		document.title = savedTitle;
		if (savedTitle !== DEFAULT_TITLE) {
			customCloakInput.value = savedTitle;
		}
	}

	document.querySelectorAll(".cloak-preset-btn").forEach((btn) => {
		btn.addEventListener("click", () => {
			applyCloakTitle(btn.dataset.title);
		});
	});

	applyCloakBtn.addEventListener("click", () => {
		applyCloakTitle(customCloakInput.value);
	});
}

function launchStealthTab() {
	closeModal(settingsModal);
	const win = window.open("about:blank", "_blank");
	if (!win) {
		error.textContent = "Popup blocked. Allow popups to open a Stealth Tab.";
		return;
	}
	const doc = win.document;
	doc.title = document.title || "New Tab";
	const iframe = doc.createElement("iframe");
	iframe.style.position = "fixed";
	iframe.style.inset = "0";
	iframe.style.width = "100%";
	iframe.style.height = "100%";
	iframe.style.border = "none";
	iframe.src = location.href;
	doc.body.style.margin = "0";
	doc.body.style.background = "#0f1115";
	doc.body.appendChild(iframe);
}

aboutBlankBtn.addEventListener("click", launchStealthTab);
modalAboutBlankBtn.addEventListener("click", launchStealthTab);

// --- Bookmarks / Quick Launch ---
function normalizeBookmarkUrl(raw) {
	const trimmed = (raw || "").trim();
	if (!trimmed) return null;
	if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
		return null;
	}
	const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : "https://" + trimmed;
	try {
		const parsed = new URL(candidate);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
		if (!parsed.hostname.includes(".")) return null;
		return parsed.toString();
	} catch {
		return null;
	}
}

function loadBookmarks() {
	try {
		const raw = storageGet(STORAGE_KEYS.BOOKMARKS);
		if (!raw) return [...DEFAULT_BOOKMARKS];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [...DEFAULT_BOOKMARKS];
	} catch {
		return [...DEFAULT_BOOKMARKS];
	}
}

function saveBookmarks(list) {
	storageSet(STORAGE_KEYS.BOOKMARKS, JSON.stringify(list));
}

function renderBookmarks() {
	const bookmarks = loadBookmarks();
	shortcutsGrid.innerHTML = "";

	bookmarks.forEach((bm, index) => {
		const card = document.createElement("div");
		card.className = "shortcut-card";
		card.setAttribute("role", "button");
		card.setAttribute("tabindex", "0");
		card.title = bm.url;

		const badge = document.createElement("span");
		badge.className = "shortcut-badge";
		badge.textContent = (bm.name || "?").charAt(0).toUpperCase();

		const name = document.createElement("span");
		name.className = "shortcut-name";
		name.textContent = bm.name;

		const removeBtn = document.createElement("button");
		removeBtn.type = "button";
		removeBtn.className = "shortcut-remove";
		removeBtn.title = "Remove shortcut";
		removeBtn.setAttribute("aria-label", `Remove ${bm.name}`);
		removeBtn.innerHTML = "&times;";
		removeBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			const updated = loadBookmarks().filter((_, i) => i !== index);
			saveBookmarks(updated);
			renderBookmarks();
		});

		card.append(badge, name, removeBtn);
		card.addEventListener("click", () => launchUrl(bm.url));
		card.addEventListener("keydown", (e) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				launchUrl(bm.url);
			}
		});

		shortcutsGrid.appendChild(card);
	});
}

// --- Recent History ---
function loadHistory() {
	try {
		const raw = storageGet(STORAGE_KEYS.HISTORY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function addHistory(url) {
	const history = loadHistory().filter((item) => item !== url);
	history.unshift(url);
	storageSet(STORAGE_KEYS.HISTORY, JSON.stringify(history.slice(0, 8)));
	renderHistory();
}

function renderHistory() {
	const history = loadHistory();
	historyList.innerHTML = "";
	historySection.classList.toggle("hidden", history.length === 0);

	history.forEach((url) => {
		const chip = document.createElement("button");
		chip.type = "button";
		chip.className = "history-chip";
		chip.title = url;

		let label = url;
		try {
			label = new URL(url).hostname.replace(/^www\./, "");
		} catch {
			// keep raw url
		}

		const span = document.createElement("span");
		span.textContent = label;
		chip.appendChild(span);
		chip.addEventListener("click", () => launchUrl(url));
		historyList.appendChild(chip);
	});
}

clearHistoryBtn.addEventListener("click", () => {
	storageRemove(STORAGE_KEYS.HISTORY);
	renderHistory();
});

// --- Modals ---
function openModal(modal) {
	modal.classList.remove("hidden");
}

function closeModal(modal) {
	modal.classList.add("hidden");
}

openSettingsBtn.addEventListener("click", () => openModal(settingsModal));
closeSettingsBtn.addEventListener("click", () => closeModal(settingsModal));
settingsModal.addEventListener("click", (e) => {
	if (e.target === settingsModal) closeModal(settingsModal);
});

function openBookmarkModal(prefillUrl = "") {
	bmUrlInput.setCustomValidity("");
	if (prefillUrl) {
		bmUrlInput.value = prefillUrl;
		try {
			bmNameInput.value = new URL(prefillUrl).hostname.replace(/^www\./, "");
		} catch {
			bmNameInput.value = "";
		}
	} else {
		bmNameInput.value = "";
		bmUrlInput.value = "";
	}
	openModal(bookmarkModal);
	bmNameInput.focus();
}

addBookmarkBtn.addEventListener("click", () => openBookmarkModal());
closeBookmarkBtn.addEventListener("click", () => closeModal(bookmarkModal));
cancelBookmarkBtn.addEventListener("click", () => closeModal(bookmarkModal));
bookmarkModal.addEventListener("click", (e) => {
	if (e.target === bookmarkModal) closeModal(bookmarkModal);
});

bmUrlInput.addEventListener("input", () => {
	bmUrlInput.setCustomValidity("");
});

addBookmarkForm.addEventListener("submit", (e) => {
	e.preventDefault();
	const name = bmNameInput.value.trim();
	const url = normalizeBookmarkUrl(bmUrlInput.value);
	if (!name) return;
	if (!url) {
		bmUrlInput.setCustomValidity("Please enter a valid http:// or https:// URL.");
		bmUrlInput.reportValidity();
		return;
	}
	const list = loadBookmarks();
	list.push({ name, url });
	saveBookmarks(list);
	renderBookmarks();
	closeModal(bookmarkModal);
});

// --- Core Scramjet Proxy Launch & Toolbar ---
function closeProxyView() {
	if (activeFrame?.frame) {
		activeFrame.frame.remove();
	}
	activeFrame = null;
	currentProxyUrl = "";
	navStack = [];
	navIndex = -1;
	updateNavButtons();
	proxyToolbar.classList.add("hidden");
	showBarBtn.classList.add("hidden");
	document.body.classList.remove("toolbar-hidden", "proxy-active");
}

function pushNavEntry(url, { replace = false } = {}) {
	if (!url) return;
	if (!replace && navStack[navIndex] === url) return;
	if (replace) {
		navStack = [url];
		navIndex = 0;
	} else {
		navStack = navStack.slice(0, navIndex + 1);
		navStack.push(url);
		navIndex = navStack.length - 1;
	}
	currentProxyUrl = url;
	toolbarUrlInput.value = url;
	updateNavButtons();
	try {
		const state = { mywebProxy: true, url, idx: navIndex };
		history.pushState(state, "");
	} catch {
		// ignore history API errors in restricted contexts
	}
}

function extractFrameUrl(frame) {
	if (!frame) return "";
	if (typeof frame.url === "string" && frame.url) return frame.url;
	return "";
}

async function ensureFrameReady() {
	if (!scramjet || !connection) {
		throw new Error("Scramjet proxy runtime is not loaded.");
	}
	await registerSW();
	if (scramjetInitPromise) {
		await scramjetInitPromise;
	}
	const wispUrl =
		(location.protocol === "https:" ? "wss" : "ws") +
		"://" +
		location.host +
		"/wisp/";
	if ((await connection.getTransport()) !== "/libcurl/index.mjs") {
		await connection.setTransport("/libcurl/index.mjs", [
			{ websocket: wispUrl },
		]);
	}
}

async function createAndAttachFrame() {
	const existingFrame = document.getElementById("sj-frame");
	if (existingFrame) existingFrame.remove();

	const frame = scramjet.createFrame();
	frame.frame.id = "sj-frame";
	document.body.appendChild(frame.frame);

	if (typeof frame.addEventListener === "function") {
		frame.addEventListener("urlchange", (e) => {
			const nextUrl = e?.url || extractFrameUrl(frame);
			if (nextUrl) {
				if (navStack[navIndex] !== nextUrl) {
					pushNavEntry(nextUrl);
					addHistory(nextUrl);
				} else {
					currentProxyUrl = nextUrl;
					toolbarUrlInput.value = nextUrl;
				}
			}
		});
	}

	frame.frame.addEventListener("load", () => {
		const nextUrl = extractFrameUrl(frame);
		if (nextUrl && navStack[navIndex] !== nextUrl) {
			pushNavEntry(nextUrl);
			addHistory(nextUrl);
		}
	});

	activeFrame = frame;
	return frame;
}

async function launchUrl(rawInput, { fromHistory = false, targetIndex = -1 } = {}) {
	const trimmed = (rawInput || "").trim();
	if (!trimmed) {
		address.focus();
		return;
	}

	if (!scramjet || !connection) {
		error.textContent = "Scramjet proxy runtime is not loaded.";
		return;
	}

	error.textContent = "";
	errorCode.textContent = "";
	setStatus("busy", "Connecting...");

	try {
		await registerSW();
	} catch (err) {
		setStatus("error", "SW Error");
		error.textContent = "Failed to register service worker.";
		errorCode.textContent = err.toString();
		throw err;
	}

	try {
		await ensureFrameReady();
		const url = search(trimmed, searchEngine.value);

		if (!activeFrame) {
			await createAndAttachFrame();
		}

		document.body.classList.remove("toolbar-hidden");
		document.body.classList.add("proxy-active");
		proxyToolbar.classList.remove("hidden");
		showBarBtn.classList.add("hidden");

		if (fromHistory) {
			if (targetIndex >= 0 && targetIndex < navStack.length) {
				navIndex = targetIndex;
			}
			currentProxyUrl = url;
			toolbarUrlInput.value = url;
			updateNavButtons();
		} else {
			pushNavEntry(url);
			addHistory(url);
		}

		activeFrame.go(url);
		setStatus("ready", "Ready");
	} catch (err) {
		setStatus("error", "Connection Error");
		error.textContent = "Failed to launch proxied page.";
		errorCode.textContent = err.toString();
		console.error(err);
	}
}

window.addEventListener("popstate", (event) => {
	const state = event.state;
	if (isClosingFromPopstate) {
		isClosingFromPopstate = false;
		if (!state?.mywebProxy) {
			closeProxyView();
		}
		return;
	}
	if (state?.mywebProxy && state.url) {
		const idx = typeof state.idx === "number" ? state.idx : navIndex;
		if (!navStack.length) {
			navStack = [state.url];
			navIndex = 0;
		} else if (idx >= 0 && idx < navStack.length) {
			navIndex = idx;
		} else {
			navStack.push(state.url);
			navIndex = navStack.length - 1;
		}
		launchUrl(state.url, { fromHistory: true, targetIndex: navIndex });
	} else if (activeFrame) {
		closeProxyView();
	}
});

form.addEventListener("submit", async (event) => {
	event.preventDefault();
	await launchUrl(address.value);
});

toolbarUrlForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	const trimmed = toolbarUrlInput.value.trim();
	if (!trimmed) return;
	await launchUrl(trimmed);
});

navBackBtn.addEventListener("click", () => {
	if (!activeFrame || navIndex <= 0) return;
	if (history.state?.mywebProxy) {
		history.back();
	} else {
		navIndex -= 1;
		const prevUrl = navStack[navIndex];
		currentProxyUrl = prevUrl;
		toolbarUrlInput.value = prevUrl;
		updateNavButtons();
		activeFrame.go(prevUrl);
	}
});

navForwardBtn.addEventListener("click", () => {
	if (!activeFrame || navIndex >= navStack.length - 1) return;
	if (history.state?.mywebProxy) {
		history.forward();
	} else {
		navIndex += 1;
		const nextUrl = navStack[navIndex];
		currentProxyUrl = nextUrl;
		toolbarUrlInput.value = nextUrl;
		updateNavButtons();
		activeFrame.go(nextUrl);
	}
});

navReloadBtn.addEventListener("click", () => {
	if (!activeFrame) return;
	try {
		if (typeof activeFrame.reload === "function") {
			activeFrame.reload();
		} else if (currentProxyUrl) {
			activeFrame.go(currentProxyUrl);
		} else {
			activeFrame.frame?.contentWindow?.location?.reload();
		}
	} catch (err) {
		console.warn("Unable to reload frame:", err);
	}
});

navHomeBtn.addEventListener("click", () => {
	const stepsBack = navIndex + 1;
	if (history.state?.mywebProxy && stepsBack > 0) {
		isClosingFromPopstate = true;
		history.go(-stepsBack);
		setTimeout(() => {
			if (isClosingFromPopstate) {
				isClosingFromPopstate = false;
				closeProxyView();
			}
		}, 200);
	} else {
		closeProxyView();
	}
});

navBookmarkBtn.addEventListener("click", () => {
	openBookmarkModal(currentProxyUrl || toolbarUrlInput.value);
});

navHideBarBtn.addEventListener("click", () => {
	document.body.classList.add("toolbar-hidden");
	proxyToolbar.classList.add("hidden");
	showBarBtn.classList.remove("hidden");
});

showBarBtn.addEventListener("click", () => {
	document.body.classList.remove("toolbar-hidden");
	proxyToolbar.classList.remove("hidden");
	showBarBtn.classList.add("hidden");
});

// --- Keyboard Shortcuts ---
document.addEventListener("keydown", (e) => {
	if (e.key === "Escape") {
		closeModal(settingsModal);
		closeModal(bookmarkModal);
		return;
	}
	const tag = document.activeElement?.tagName;
	if (
		e.key === "/" &&
		tag !== "INPUT" &&
		tag !== "TEXTAREA" &&
		tag !== "SELECT" &&
		!activeFrame
	) {
		e.preventDefault();
		address.focus();
	}
});

// --- Initialize ---
initSearchEngine();
initCloak();
renderBookmarks();
renderHistory();
updateClearButton();
updateNavButtons();



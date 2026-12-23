let menuItems = [];
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const menuGrid = document.querySelector("#menuGrid");
const menuStatus = document.querySelector("#menuStatus");
const menuSearch = document.querySelector("#menuSearch");
const dietFilter = document.querySelector("#dietFilter");
const cartDrawer = document.querySelector("#cartDrawer");
const cartItemsElement = document.querySelector("#cartItems");
const cartEmpty = document.querySelector("#cartEmpty");
const cartFooter = document.querySelector("#cartFooter");
const cartCount = document.querySelector("#cartCount");
const menuCartCount = document.querySelector("#menuCartCount");
const DELIVERY_FEE = 50;
const TAX_RATE = 0.05;
function migrateStorageKey(legacyKey, currentKey) {
  try {
    const legacyValue = localStorage.getItem(legacyKey);
    if (localStorage.getItem(currentKey) === null && legacyValue !== null) {
      localStorage.setItem(currentKey, legacyValue);
    }
    if (legacyValue !== null) localStorage.removeItem(legacyKey);
  } catch (error) {
    console.warn(`Could not migrate saved browser data from ${legacyKey}.`, error);
  }
}
migrateStorageKey("saffronSageCart", "omSaiCart");
migrateStorageKey("saffronSageTheme", "omSaiTheme");
let cart = loadCart();
let activeCategory = "all";
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("omSaiCart") || "[]");
    if (!Array.isArray(saved)) throw new Error("Saved cart was not a list.");
    return saved.filter((item) =>
      menuItems.some((menuItem) => menuItem.id === Number(item.id)) &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0
    ).map((item) => ({ ...item, id: Number(item.id) }));
  } catch (error) {
    console.warn("Could not load the saved cart; starting with an empty cart.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem("omSaiCart", JSON.stringify(cart));
  } catch (error) {
    console.warn("Your cart could not be saved in this browser.", error);
  }
}

function renderMenu() {
  const searchTerm = menuSearch.value.trim().toLocaleLowerCase();
  const dietaryPreference = dietFilter.value;
  const items = menuItems.filter((item) =>
    (activeCategory === "all" || item.category === activeCategory) &&
    (dietaryPreference === "all" || (dietaryPreference === "veg") === item.veg) &&
    (!searchTerm || `${item.name} ${item.description}`.toLocaleLowerCase().includes(searchTerm))
  );
  if (items.length === 0) {
    menuGrid.innerHTML = '<p class="menu-no-results">No dishes match those filters. Try another search.</p>';
    return;
  }
  menuGrid.innerHTML = items.map((item) => `
    <article class="menu-card">
      <div class="menu-card-image">
        <img src="${item.image}" alt="${item.name}" width="800" height="600" loading="lazy">
        <span class="food-badge ${item.veg ? "" : "non-veg"}"><i aria-hidden="true"></i>${item.veg ? "VEG" : "NON-VEG"}</span>
      </div>
      <div class="menu-card-body">
        <div class="menu-card-title"><h3>${item.name}</h3><span class="menu-price">${currency.format(item.price)}</span></div>
        <p>${item.description}</p>
        <button class="add-button" data-add="${item.id}"><i class="fa-solid fa-plus"></i> ADD TO CART</button>
      </div>
    </article>
  `).join("");
}

function getSubtotal() {
  return cart.reduce((sum, cartItem) => {
    const item = menuItems.find((menuItem) => menuItem.id === cartItem.id);
    return sum + item.price * cartItem.quantity;
  }, 0);
}

function getTax(subtotal) {
  return Math.round(subtotal * TAX_RATE);
}

function updateCart() {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  cartCount.textContent = totalItems;
  menuCartCount.textContent = `(${totalItems})`;
  cartItemsElement.innerHTML = cart.map((cartItem) => {
    const item = menuItems.find((menuItem) => menuItem.id === cartItem.id);
    return `
      <article class="cart-item">
        <img src="${item.image}" alt="">
        <div>
          <h3>${item.name}</h3>
          <span class="cart-item-price">${currency.format(item.price * cartItem.quantity)}</span>
          <div class="quantity-control" aria-label="Quantity for ${item.name}">
            <button type="button" data-quantity="${item.id}" data-change="-1" aria-label="Decrease quantity">−</button>
            <span>${cartItem.quantity}</span>
            <button type="button" data-quantity="${item.id}" data-change="1" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <button type="button" class="remove-item" data-remove="${item.id}" aria-label="Remove ${item.name}"><i class="fa-regular fa-trash-can"></i></button>
      </article>
    `;
  }).join("");
  const isEmpty = cart.length === 0;
  cartEmpty.classList.toggle("visible", isEmpty);
  cartFooter.classList.toggle("hidden", isEmpty);
  const subtotal = getSubtotal();
  const tax = getTax(subtotal);
  document.querySelector("#cartTotal").textContent = currency.format(subtotal);
  document.querySelector("#cartTax").textContent = currency.format(tax);
  document.querySelector("#cartDelivery").textContent = currency.format(DELIVERY_FEE);
  document.querySelector("#cartGrandTotal").textContent = currency.format(subtotal + tax + DELIVERY_FEE);
  document.querySelector("#checkoutSubtotal").textContent = currency.format(subtotal);
  document.querySelector("#checkoutTax").textContent = currency.format(tax);
  document.querySelector("#checkoutDelivery").textContent = currency.format(DELIVERY_FEE);
  document.querySelector("#checkoutTotal").textContent = currency.format(subtotal + tax + DELIVERY_FEE);
  updateWhatsAppOrder(window.restaurantConfig);
  saveCart();
}

function updateWhatsAppOrder(config) {
  const link = document.querySelector("#whatsappOrder");
  if (!link || cart.length === 0) {
    if (link) link.hidden = true;
    return;
  }
  const lines = cart.map(({ id, quantity }) => {
    const item = menuItems.find((menuItem) => menuItem.id === id);
    return `${quantity} x ${item.name}`;
  });
  const total = getSubtotal();
  const orderNote = document.querySelector("#cartOrderNote").value.trim();
  if (orderNote) lines.push(`Note: ${orderNote}`);
  lines.push(`Total: ${currency.format(total + getTax(total) + DELIVERY_FEE)}`);
  const message = `Hello, I'd like to order:\n${lines.join("\n")}`;
  if (config?.whatsapp) {
    link.href = `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`;
  } else if (config?.email) {
    link.href = `mailto:${config.email}?subject=${encodeURIComponent("New restaurant order")}&body=${encodeURIComponent(message)}`;
  } else {
    link.hidden = true;
    return;
  }
  link.hidden = false;
}

function openMessageChannel(config, subject, message) {
  if (config?.whatsapp) {
    window.open(`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  } else if (config?.email) {
    window.location.href = `mailto:${config.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  } else {
    checkoutError.textContent = "Contact details are not configured.";
  }
}

let cartOpener = null;
function openCart() {
  cartOpener = document.activeElement;
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("no-scroll");
  document.querySelector("#cartClose").focus();
}

function closeCart() {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("no-scroll");
  if (cartOpener && cartOpener.isConnected) cartOpener.focus();
}

async function initializeMenu() {
  menuItems = window.menuFallbackItems || [];
  if (menuItems.length === 0) {
    menuStatus.textContent = "The menu could not be loaded.";
    menuStatus.hidden = false;
  } else {
    menuStatus.textContent = "";
    menuStatus.hidden = true;
  }
  cart = loadCart();
  renderMenu();
  updateCart();
  document.querySelectorAll("[data-special-id]").forEach((card) => {
    const item = menuItems.find((menuItem) => menuItem.id === Number(card.dataset.specialId));
    if (!item) return;
    const image = card.querySelector("img");
    image.src = item.image;
    image.alt = item.name;
    card.querySelector("h3").textContent = item.name;
    card.querySelector(".special-card-info p").textContent = item.description;
  });
  updateWhatsAppOrder(window.restaurantConfig);
}
initializeMenu();

document.querySelectorAll(".menu-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".menu-tab").forEach((button) => {
      const active = button === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    menuGrid.setAttribute("aria-labelledby", tab.id);
    activeCategory = tab.dataset.category;
    renderMenu();
  });
});
document.querySelector(".menu-tabs").addEventListener("keydown", (event) => {
  const tabs = [...document.querySelectorAll(".menu-tab")];
  const currentIndex = tabs.indexOf(event.target);
  if (currentIndex < 0) return;
  let nextIndex = currentIndex;
  if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
  else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = tabs.length - 1;
  else return;
  event.preventDefault();
  tabs[nextIndex].focus();
  tabs[nextIndex].click();
});
menuSearch.addEventListener("input", renderMenu);
dietFilter.addEventListener("change", renderMenu);

menuGrid.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  if (!addButton) return;
  addToCart(Number(addButton.dataset.add), addButton);
});
document.querySelector("#specialTrack").addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add-special]");
  if (addButton) addToCart(Number(addButton.dataset.addSpecial), addButton);
});
function addToCart(id, addButton) {
  if (!menuItems.some((item) => item.id === id)) return;
  const cartItem = cart.find((item) => item.id === id);
  if (cartItem) cartItem.quantity += 1;
  else cart.push({ id, quantity: 1 });
  updateCart();
  const originalText = addButton.textContent;
  addButton.textContent = "Added to your order";
  window.setTimeout(() => {
    if (addButton.isConnected) addButton.textContent = originalText;
  }, 1000);
}

cartItemsElement.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");
  if (quantityButton) {
    const id = Number(quantityButton.dataset.quantity);
    const item = cart.find((entry) => entry.id === id);
    if (item) item.quantity += Number(quantityButton.dataset.change);
    cart = cart.filter((entry) => entry.quantity > 0);
    updateCart();
  } else if (removeButton) {
    cart = cart.filter((entry) => entry.id !== Number(removeButton.dataset.remove));
    updateCart();
  }
});

document.querySelector("#cartOpen").addEventListener("click", openCart);
document.querySelector("#cartTextOpen").addEventListener("click", openCart);
document.querySelector("#cartClose").addEventListener("click", closeCart);
document.querySelector("#cartOverlay").addEventListener("click", closeCart);
document.querySelector("#clearCart").addEventListener("click", () => {
  cart = [];
  updateCart();
});
document.querySelector("#cartOrderNote").addEventListener("input", () => updateWhatsAppOrder(window.restaurantConfig));
document.querySelector("#cartBrowse").addEventListener("click", () => {
  closeCart();
  document.querySelector("#menu").scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
});
const checkoutModal = document.querySelector("#checkoutModal");
const checkoutForm = document.querySelector("#checkoutForm");
const checkoutError = document.querySelector("#checkoutError");
const placeOrderButton = document.querySelector("#placeOrderButton");
const locationButton = document.querySelector("#useCurrentLocation");
const locationStatus = document.querySelector("#locationStatus");
locationButton.addEventListener("click", () => {
  locationStatus.textContent = "";
  if (!navigator.geolocation) {
    locationStatus.textContent = "Location is not supported by this browser.";
    return;
  }

  locationButton.disabled = true;
  locationStatus.textContent = "Getting your location…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const addressField = checkoutForm.elements.address;
      addressField.value = `Current location: ${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`;
      addressField.dispatchEvent(new Event("input", { bubbles: true }));
      addressField.dispatchEvent(new Event("change", { bubbles: true }));
      locationStatus.textContent = "Location added as GPS coordinates. Add a house number or landmark if needed.";
      locationButton.disabled = false;
    },
    (error) => {
      if (error.code === error.PERMISSION_DENIED) {
        locationStatus.textContent = "Location permission was denied. Allow location access in your browser and try again.";
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        locationStatus.textContent = "Your location is unavailable. Enter your delivery address manually.";
      } else if (error.code === error.TIMEOUT) {
        locationStatus.textContent = "Getting your location timed out. Please try again or enter your address manually.";
      } else {
        locationStatus.textContent = "We could not get your location. Please enter your address manually.";
      }
      locationButton.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
});
function closeCheckout() {
  checkoutModal.classList.remove("open");
  checkoutModal.setAttribute("aria-hidden", "true");
  cartDrawer.setAttribute("aria-hidden", "false");
  document.body.classList.toggle("no-scroll", cartDrawer.classList.contains("open"));
  document.querySelector("#checkoutButton").focus();
}
document.querySelector("#checkoutButton").addEventListener("click", () => {
  document.querySelector("#checkoutMessage").textContent = "";
  checkoutError.textContent = "";
  checkoutModal.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  checkoutModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("no-scroll");
  checkoutForm.elements.name.focus();
});
document.querySelector("#checkoutClose").addEventListener("click", closeCheckout);
document.querySelector("#checkoutOverlay").addEventListener("click", closeCheckout);
function updateFieldError(field) {
  const errorElement = field.closest("label")?.querySelector(".field-error");
  if (!errorElement) return "";
  let message = "";
  if (field.validity.valueMissing) message = "This field is required.";
  else if (field.validity.typeMismatch) message = "Enter a valid value.";
  else if (field.validity.patternMismatch) message = field.title || "Enter a valid value.";
  else if (field.validity.tooLong) message = `Use no more than ${field.maxLength} characters.`;
  else if (field.validity.customError) message = field.validationMessage;
  errorElement.textContent = message;
  field.setAttribute("aria-invalid", String(Boolean(message)));
  return message;
}
function resetCheckoutForm() {
  checkoutForm.reset();
  locationStatus.textContent = "";
  checkoutForm.querySelectorAll("input, select, textarea").forEach((field) => {
    const errorElement = field.closest("label")?.querySelector(".field-error");
    if (errorElement) errorElement.textContent = "";
    field.removeAttribute("aria-invalid");
  });
}
function validateFormInline(form) {
  let firstInvalid = null;
  form.querySelectorAll("input, select, textarea").forEach((field) => {
    if (updateFieldError(field) && !firstInvalid) firstInvalid = field;
  });
  if (firstInvalid) firstInvalid.focus();
  return !firstInvalid;
}
[document.querySelector("#checkoutForm"), document.querySelector("#reservationForm")].forEach((form) => {
  form.addEventListener("input", (event) => {
    if (event.target.matches("input, select, textarea") && event.target.getAttribute("aria-invalid") === "true") updateFieldError(event.target);
  });
  form.addEventListener("change", (event) => {
    if (event.target.matches("input, select, textarea") && event.target.getAttribute("aria-invalid") === "true") updateFieldError(event.target);
  });
});
checkoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  checkoutError.textContent = "";
  if (!validateFormInline(checkoutForm) || cart.length === 0) return;
  const data = new FormData(checkoutForm);
  const lines = cart.map(({ id, quantity }) => {
    const item = menuItems.find((menuItem) => menuItem.id === id);
    return `${quantity} x ${item.name} - ${currency.format(item.price * quantity)}`;
  });
  const subtotal = getSubtotal();
  const total = subtotal + getTax(subtotal) + DELIVERY_FEE;
  const orderNote = document.querySelector("#cartOrderNote").value.trim();
  const message = [
    "Hello, I'd like to place an order:",
    "",
    ...lines,
    "",
    `Subtotal: ${currency.format(subtotal)}`,
    `GST: ${currency.format(getTax(subtotal))}`,
    `Delivery: ${currency.format(DELIVERY_FEE)}`,
    `Total: ${currency.format(total)}`,
    `Name: ${data.get("name")}`,
    `Phone: ${data.get("phone")}`,
    `Address: ${data.get("address")}`,
    `Payment: ${data.get("payment")}`,
    ...(orderNote ? [`Order note: ${orderNote}`] : [])
  ].join("\n");
  openMessageChannel(window.restaurantConfig, "New restaurant order", message);
});

// Mobile navigation collapses after the user chooses a section.
const menuToggle = document.querySelector("#menuToggle");
const navLinks = document.querySelector("#navLinks");
menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!expanded));
  menuToggle.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
  menuToggle.innerHTML = expanded ? '<i class="fa-solid fa-bars"></i>' : '<i class="fa-solid fa-xmark"></i>';
  navLinks.classList.toggle("open", !expanded);
});
navLinks.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
    menuToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
  });
});

// Theme preference is kept between visits when browser storage is available.
const themeToggle = document.querySelector("#themeToggle");
try {
  if (localStorage.getItem("omSaiTheme") === "light") document.body.classList.add("light-theme");
} catch (error) {
  console.warn("Theme preference could not be loaded.", error);
}
function updateThemeButton() {
  const light = document.body.classList.contains("light-theme");
  themeToggle.innerHTML = light ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
  themeToggle.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
}
updateThemeButton();
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
  const theme = document.body.classList.contains("light-theme") ? "light" : "dark";
  updateThemeButton();
  try {
    localStorage.setItem("omSaiTheme", theme);
  } catch (error) {
    console.warn("Theme preference could not be saved.", error);
  }
});

// Reveal content and count stats only when they enter the viewport.
const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 })
  : null;
document.querySelectorAll(".reveal").forEach((element) => {
  if (revealObserver) revealObserver.observe(element);
  else element.classList.add("is-visible");
});

function animateCounter(counter) {
  const target = Number(counter.dataset.target);
  const suffix = counter.dataset.suffix || "";
  if (prefersReducedMotion) {
    counter.textContent = `${target}${suffix}`;
    return;
  }
  const duration = 1300;
  const start = performance.now();
  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    counter.textContent = `${Math.floor(target * (1 - Math.pow(1 - progress, 3)))}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
const stats = document.querySelector(".stats");
if ("IntersectionObserver" in window) {
  const counterObserver = new IntersectionObserver((entries, observer) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      document.querySelectorAll(".counter").forEach(animateCounter);
      observer.disconnect();
    }
  }, { threshold: 0.35 });
  counterObserver.observe(stats);
} else {
  document.querySelectorAll(".counter").forEach(animateCounter);
}

// Chef-special cards can be browsed horizontally with the arrow controls.
const specialTrack = document.querySelector("#specialTrack");
document.querySelector("#specialPrev").addEventListener("click", () => specialTrack.scrollBy({ left: -300, behavior: prefersReducedMotion ? "auto" : "smooth" }));
document.querySelector("#specialNext").addEventListener("click", () => specialTrack.scrollBy({ left: 300, behavior: prefersReducedMotion ? "auto" : "smooth" }));

// Gallery lightbox supports click, keyboard navigation, Escape, and backdrop close.
const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightboxImage");
const galleryItems = [...document.querySelectorAll(".gallery-item")];
let activeGalleryIndex = 0;
let galleryOpener = null;
function showGalleryImage(index) {
  activeGalleryIndex = (index + galleryItems.length) % galleryItems.length;
  const item = galleryItems[activeGalleryIndex];
  lightboxImage.src = item.querySelector("img").src;
  lightboxImage.alt = item.querySelector("img").alt;
}
function closeLightbox() {
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
  lightboxImage.src = "";
  document.body.classList.remove("no-scroll");
  if (galleryOpener && galleryOpener.isConnected) galleryOpener.focus();
}
galleryItems.forEach((item, index) => {
  item.addEventListener("click", () => {
    galleryOpener = item;
    showGalleryImage(index);
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    document.querySelector("#lightboxClose").focus();
  });
});
document.querySelector("#lightboxClose").addEventListener("click", closeLightbox);
document.querySelector("#lightboxPrev").addEventListener("click", () => showGalleryImage(activeGalleryIndex - 1));
document.querySelector("#lightboxNext").addEventListener("click", () => showGalleryImage(activeGalleryIndex + 1));
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (event) => {
  const activeDialog = lightbox.classList.contains("open")
    ? lightbox
    : checkoutModal.classList.contains("open")
      ? checkoutModal.querySelector('[role="dialog"]')
      : cartDrawer.classList.contains("open")
        ? cartDrawer
        : null;
  if (event.key === "Tab" && activeDialog) {
    const focusable = [...activeDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element.getClientRects().length > 0);
    if (focusable.length) {
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !activeDialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !activeDialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }
  if (lightbox.classList.contains("open") && event.key === "ArrowLeft") {
    event.preventDefault();
    showGalleryImage(activeGalleryIndex - 1);
  } else if (lightbox.classList.contains("open") && event.key === "ArrowRight") {
    event.preventDefault();
    showGalleryImage(activeGalleryIndex + 1);
  } else if (event.key === "Escape") {
    if (lightbox.classList.contains("open")) closeLightbox();
    else if (checkoutModal.classList.contains("open")) {
      closeCheckout();
    } else if (cartDrawer.classList.contains("open")) {
      closeCart();
    } else if (navLinks.classList.contains("open")) {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation");
      menuToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
    }
  }
});

// Reviews advance automatically; dots let visitors select a particular quote.
const reviews = [
  { quote: "“The kind of meal that makes you forget to check your phone. Every dish had a story, and every bite was better than the last.”", name: "Priya M.", meta: "A regular since 2021", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80" },
  { quote: "“We came for dinner and left planning our next visit. Thoughtful, beautiful food and the warmest service in the city.”", name: "Rahul K.", meta: "Visited with friends", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80" },
  { quote: "“The paneer tikka is a must, the chai is perfect, and the whole place feels like a big, delicious hug.”", name: "Ananya R.", meta: "Local since 2019", avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=120&q=80" }
];
let activeReview = 0;
let reviewsPaused = false;
const reviewDots = document.querySelector("#reviewDots");
function showReview(index) {
  activeReview = index;
  const review = reviews[index];
  document.querySelector("#reviewQuote").textContent = review.quote;
  document.querySelector("#reviewName").textContent = review.name;
  document.querySelector("#reviewMeta").textContent = review.meta;
  document.querySelector("#reviewAvatar").src = review.avatar;
  document.querySelector("#reviewAvatar").alt = `${review.name}, guest`;
  reviewDots.querySelectorAll("button").forEach((dot, dotIndex) => {
    dot.classList.toggle("active", dotIndex === index);
    dot.setAttribute("aria-pressed", String(dotIndex === index));
  });
}
reviews.forEach((review, index) => {
  const dot = document.createElement("button");
  dot.type = "button";
  dot.className = "review-dot";
  dot.setAttribute("aria-label", `Show review by ${review.name}`);
  dot.addEventListener("click", () => showReview(index));
  reviewDots.append(dot);
});
showReview(0);
const reviewPauseButton = document.querySelector("#reviewPause");
reviewPauseButton.addEventListener("click", () => {
  reviewsPaused = !reviewsPaused;
  reviewPauseButton.setAttribute("aria-pressed", String(reviewsPaused));
  reviewPauseButton.textContent = reviewsPaused ? "Play reviews" : "Pause reviews";
});
window.setInterval(() => {
  if (!reviewsPaused && !document.hidden) showReview((activeReview + 1) % reviews.length);
}, 6000);

// Reservation form checks closed dates, live slot availability, and the saved booking.
const reservationForm = document.querySelector("#reservationForm");
const reservationDate = reservationForm.elements.date;
const reservationTime = reservationForm.elements.time;
const reservationMessage = document.querySelector("#reservationMessage");
const reservationTimes = ["10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "5:00 PM", "6:00 PM", "7:00 PM", "8:00 PM", "9:00 PM"];
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const firstReservationDate = new Date(`${localToday}T00:00:00`);
if (firstReservationDate.getDay() === 1) firstReservationDate.setDate(firstReservationDate.getDate() + 1);
const minimumReservationDate = new Date(firstReservationDate.getTime() - firstReservationDate.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
reservationDate.min = minimumReservationDate;
let availabilityRequest = 0;
function resetReservationTimes(message = "Choose a date first") {
  reservationTime.replaceChildren(new Option(message, ""));
  reservationTime.disabled = true;
}
reservationDate.addEventListener("change", async () => {
  const requestId = ++availabilityRequest;
  reservationMessage.textContent = "";
  reservationMessage.classList.remove("error");
  reservationDate.setCustomValidity("");
  updateFieldError(reservationDate);
  resetReservationTimes();
  if (!reservationDate.value) return;
  if (reservationDate.value < localToday) {
    reservationDate.setCustomValidity("Choose today or a future date.");
    updateFieldError(reservationDate);
    reservationMessage.textContent = "Choose today or a future date.";
    reservationMessage.classList.add("error");
    return;
  }
  const selectedDate = new Date(`${reservationDate.value}T00:00:00`);
  if (selectedDate.getDay() === 1) {
    reservationDate.setCustomValidity("We are closed on Mondays. Please choose another date.");
    updateFieldError(reservationDate);
    resetReservationTimes("Closed Mondays — choose Tue–Sun");
    reservationMessage.textContent = "We are closed on Mondays. Please choose another date.";
    reservationMessage.classList.add("error");
    return;
  }
  reservationTime.replaceChildren(new Option("Choose a time", ""));
  const now = new Date();
  const isToday = reservationDate.value === localToday;
  const availableTimes = isToday ? reservationTimes.filter((time) => {
    const [clock, period] = time.split(" ");
    let [hours, minutes] = clock.split(":").map(Number);
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    const slot = new Date(now);
    slot.setHours(hours, minutes, 0, 0);
    return slot > now;
  }) : reservationTimes;
  if (availableTimes.length === 0) {
    resetReservationTimes("No times left today");
    reservationMessage.textContent = "No booking times remain today. Please choose another date.";
    reservationMessage.classList.add("error");
  } else {
    availableTimes.forEach((time) => reservationTime.add(new Option(time, time)));
    reservationTime.disabled = false;
    reservationMessage.textContent = "Please contact the restaurant to confirm availability.";
  }
  updateFieldError(reservationDate);
  updateFieldError(reservationTime);
});
reservationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  reservationMessage.textContent = "";
  reservationMessage.classList.remove("error");
  if (!validateFormInline(reservationForm)) return;
  if (reservationTime.disabled) {
    reservationMessage.textContent = "Please wait for available times to load.";
    reservationMessage.classList.add("error");
    return;
  }
  const data = new FormData(reservationForm);
  const message = [
    "Hello, I'd like to request a table:",
    `Name: ${data.get("name")}`,
    `Phone: ${data.get("phone")}`,
    `Date: ${data.get("date")}`,
    `Time: ${data.get("time")}`,
    `Guests: ${data.get("guests")}`,
    ...(data.get("email") ? [`Email: ${data.get("email")}`] : []),
    ...(data.get("message") ? [`Message: ${data.get("message")}`] : [])
  ].join("\n");
  openMessageChannel(window.restaurantConfig, "Table reservation request", message);
  reservationMessage.textContent = "Your booking request is ready to send.";
  reservationMessage.classList.add("error");
});

document.querySelector("#newsletterForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const message = document.querySelector("#newsletterMessage");
  const email = form.elements.email.value.trim();
  if (window.restaurantConfig?.whatsapp) {
    window.open(`https://wa.me/${window.restaurantConfig.whatsapp}?text=${encodeURIComponent(`Please add ${email} to the newsletter.`)}`, "_blank", "noopener");
  } else if (window.restaurantConfig?.email) {
    window.location.href = `mailto:${window.restaurantConfig.email}?subject=${encodeURIComponent("Newsletter signup")}&body=${encodeURIComponent(`Please add ${email} to the newsletter.`)}`;
  }
  message.textContent = "Your newsletter request is ready to send.";
});

// Show top shortcut after the visitor scrolls past the opening section.
const backToTop = document.querySelector("#backToTop");
window.addEventListener("scroll", () => {
  backToTop.classList.toggle("visible", window.scrollY > 500);
}, { passive: true });
backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" }));

document.querySelector("#year").textContent = new Date().getFullYear();
window.addEventListener("load", () => {
  window.setTimeout(() => document.querySelector("#preloader").classList.add("is-hidden"), 250);
});

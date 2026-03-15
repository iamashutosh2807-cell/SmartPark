// ============================================
// LOADING SCREEN
// ============================================
const loaderMessages = [
  "Initializing AI Engine...",
  "Scanning nearby parking zones...",
  "Analyzing traffic patterns...",
  "Loading real-time availability...",
  "Almost ready..."
];

let loaderProgress = 0;
const loaderInterval = setInterval(() => {
  loaderProgress += 20;
  document.getElementById('loaderFill').style.width = loaderProgress + '%';
  document.getElementById('loaderText').textContent =
    loaderMessages[Math.floor(loaderProgress / 20) - 1];

  if (loaderProgress >= 100) {
    clearInterval(loaderInterval);
    setTimeout(() => {
      document.getElementById('loaderOverlay').classList.add('hidden');
      setTimeout(() => {
        document.getElementById('loaderOverlay').style.display = 'none';
        initMap();
      }, 500);
    }, 400);
  }
}, 500);

// ============================================
// GLOBAL STATE
// ============================================
let map;
let markers = [];
let selectedSpot = null;
let selectedHours = 1;
let currentFilter = 'all';

// ============================================
// INITIALIZE MAP
// ============================================
function initMap() {
  map = L.map('map', {
    center: [12.9716, 77.5946],
    zoom: 14,
    zoomControl: true,
  });

  // Dark theme map tiles
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '© OpenStreetMap © CARTO',
    maxZoom: 19,
  }).addTo(map);

  // User location marker
  const userIcon = L.divIcon({
    className: '',
    html: `<div style="width:16px;height:16px;background:#4f8ef7;border:3px solid white;
            border-radius:50%;box-shadow:0 0 10px rgba(79,142,247,0.8)"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

  L.marker([12.9716, 77.5946], { icon: userIcon })
    .addTo(map)
    .bindPopup('<b>📍 You are here</b>');

  renderCards(parkingData);
  addMapMarkers(parkingData);
  runAIPrediction();
}

// ============================================
// RENDER PARKING CARDS
// ============================================
function renderCards(data) {
  const container = document.getElementById('cardsContainer');
  document.getElementById('spotCount').textContent = `${data.length} spots found`;
  container.innerHTML = '';

  data.forEach((spot, index) => {
    const occupancy = Math.round(((spot.totalSpots - spot.availableSpots) / spot.totalSpots) * 100);
    const cardColor = spot.availableSpots === 0 ? 'card-red' : occupancy >= 80 ? 'card-yellow' : 'card-green';
    const badgeClass = spot.availableSpots === 0 ? 'badge-red' : occupancy >= 80 ? 'badge-yellow' : 'badge-green';
    const badgeText = spot.availableSpots === 0 ? '🔴 Full' : occupancy >= 80 ? '🟡 Filling Fast' : '🟢 Available';
    const fillColor = spot.availableSpots === 0 ? '#ef4444' : occupancy >= 80 ? '#f59e0b' : '#22c55e';
    const aiText = getAIPrediction(spot);

    const card = document.createElement('div');
    card.className = `parking-card ${cardColor}`;
    card.id = `card-${spot.id}`;
    card.innerHTML = `
      <div class="card-top">
        <div>
          <div class="card-name">${spot.name}</div>
          <div class="card-address">${spot.address}</div>
        </div>
        <span class="availability-badge ${badgeClass}">${badgeText}</span>
      </div>
      <div class="card-stats">
        <div class="stat">
          <i class="fas fa-car"></i>
          <span><strong>${spot.availableSpots}</strong>/${spot.totalSpots} spots</span>
        </div>
        <div class="stat">
          <i class="fas fa-rupee-sign"></i>
          <span><strong>₹${spot.pricePerHour}</strong>/hr</span>
        </div>
        <div class="stat">
          <i class="fas fa-location-dot"></i>
          <span><strong>${spot.distance}</strong></span>
        </div>
        <div class="stat">
          <i class="fas fa-star"></i>
          <span><strong>${spot.rating}</strong></span>
        </div>
      </div>
      <div class="occupancy-bar">
        <div class="occupancy-fill" style="width:${occupancy}%;background:${fillColor}"></div>
      </div>
      <div class="card-bottom">
        <div class="card-features">
          ${spot.features.map(f => `<span class="feature-tag">${f}</span>`).join('')}
        </div>
        <button class="reserve-btn"
          ${spot.availableSpots === 0 ? 'disabled' : `onclick="openModal(${spot.id})"`}>
          ${spot.availableSpots === 0 ? 'Full' : 'Reserve'}
        </button>
      </div>
      <div class="ai-prediction">
        <i class="fas fa-brain"></i> ${aiText}
      </div>
    `;

    card.style.opacity = '0';
    card.style.transform = 'translateY(10px)';
    container.appendChild(card);

    setTimeout(() => {
      card.style.transition = 'all 0.3s ease';
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    }, index * 80);

    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('reserve-btn')) return;
      map.panTo([spot.lat, spot.lng]);
      map.setZoom(16);
    });
  });
}

// ============================================
// ADD MAP MARKERS
// ============================================
function addMapMarkers(data) {
  markers.forEach(m => map.removeLayer(m));
  markers = [];

  data.forEach((spot) => {
    const occupancy = Math.round(((spot.totalSpots - spot.availableSpots) / spot.totalSpots) * 100);
    const color = spot.availableSpots === 0 ? '#ef4444' : occupancy >= 80 ? '#f59e0b' : '#22c55e';

    const icon = L.divIcon({
      className: '',
      html: `<div style="background:${color};color:white;padding:4px 8px;
              border-radius:8px;font-size:11px;font-weight:700;
              border:2px solid white;white-space:nowrap;
              box-shadow:0 2px 8px rgba(0,0,0,0.4)">
              ₹${spot.pricePerHour}
            </div>`,
      iconAnchor: [20, 10],
    });

    const marker = L.marker([spot.lat, spot.lng], { icon })
      .addTo(map)
      .bindPopup(`
        <div style="min-width:180px;font-family:Inter,sans-serif;">
          <div style="font-weight:700;font-size:14px;margin-bottom:6px;">${spot.name}</div>
          <div style="font-size:12px;color:#666;margin-bottom:8px;">${spot.address}</div>
          <div style="font-size:12px;margin-bottom:8px;">
            🚗 ${spot.availableSpots} free &nbsp;|&nbsp;
            💰 ₹${spot.pricePerHour}/hr &nbsp;|&nbsp;
            📍 ${spot.distance}
          </div>
          ${spot.availableSpots > 0
            ? `<button onclick="openModal(${spot.id})"
                style="background:linear-gradient(135deg,#4f8ef7,#7c3aed);color:white;border:none;
                padding:7px 14px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;width:100%">
                Reserve Now
              </button>`
            : `<div style="color:#ef4444;font-size:12px;font-weight:600;text-align:center">Parking Full</div>`
          }
        </div>
      `);

    markers.push(marker);
  });
}

// ============================================
// AI PREDICTION ENGINE
// ============================================
function getAIPrediction(spot) {
  const hour = new Date().getHours();
  const day = new Date().getDay();
  const occupancy = ((spot.totalSpots - spot.availableSpots) / spot.totalSpots) * 100;
  const isWeekend = day === 0 || day === 6;
  const isMorningRush = hour >= 8 && hour <= 10;
  const isEveningRush = hour >= 17 && hour <= 20;
  const isLunch = hour >= 12 && hour <= 14;

  if (spot.availableSpots === 0) return 'Currently full — may open in ~30 mins';
  if (occupancy >= 80 && (isMorningRush || isEveningRush)) return '⚠️ Will be full in ~15 mins';
  if (occupancy >= 60 && isWeekend) return '⚠️ Filling fast — weekend rush';
  if (occupancy < 30 && !isWeekend) return '✅ Plenty of space for next 2 hrs';
  if (isLunch && occupancy >= 50) return '⚠️ Lunch rush — expect to fill soon';
  if (isMorningRush) return '⚠️ Morning rush — book now!';
  if (isEveningRush) return '⚠️ Evening rush — filling quickly';
  if (occupancy < 20) return '✅ Very spacious right now';
  return '✅ Stable availability expected';
}

function runAIPrediction() {
  const hour = new Date().getHours();
  const day = new Date().getDay();
  const isWeekend = day === 0 || day === 6;

  let predText = '';
  if (hour >= 8 && hour <= 10) predText = '🚨 Morning rush hour detected! Parking filling up fast across the city.';
  else if (hour >= 12 && hour <= 14) predText = '🍽️ Lunch hour — commercial parking lots near malls are getting busy.';
  else if (hour >= 17 && hour <= 20) predText = '🚗 Evening peak traffic! Most parking near offices will be full soon.';
  else if (isWeekend) predText = '📅 Weekend detected — mall & entertainment parking will fill up by noon.';
  else predText = '✅ Traffic is moderate. Good time to find parking easily!';

  document.getElementById('aiPredictionText').textContent = predText;

  const barsContainer = document.getElementById('predictionBars');
  barsContainer.innerHTML = '';

  for (let i = 0; i < 4; i++) {
    const futureHour = (hour + i) % 24;
    const label = futureHour === hour ? 'Now' : `+${i}h`;
    let busyLevel = 40;
    if (futureHour >= 8 && futureHour <= 10) busyLevel = 85;
    else if (futureHour >= 12 && futureHour <= 14) busyLevel = 70;
    else if (futureHour >= 17 && futureHour <= 20) busyLevel = 90;
    else if (isWeekend) busyLevel = 65;
    else if (futureHour >= 22 || futureHour <= 6) busyLevel = 15;

    const barColor = busyLevel >= 80 ? '#ef4444' : busyLevel >= 60 ? '#f59e0b' : '#22c55e';

    barsContainer.innerHTML += `
      <div class="pred-bar-row">
        <span class="pred-bar-label">${label}</span>
        <div class="pred-bar-track">
          <div class="pred-bar-fill" style="width:0%;background:${barColor}"
            data-width="${busyLevel}"></div>
        </div>
        <span class="pred-bar-val">${busyLevel}%</span>
      </div>
    `;
  }

  setTimeout(() => {
    document.querySelectorAll('.pred-bar-fill').forEach(bar => {
      bar.style.width = bar.dataset.width + '%';
    });
  }, 300);
}

// ============================================
// FILTER FUNCTIONALITY
// ============================================
function filterSpots(type) {
  currentFilter = type;
  document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
  event.target.classList.add('active');

  let filtered = [...parkingData];
  if (type === 'available') filtered = filtered.filter(s => s.availableSpots > 0);
  else if (type === 'cheap') filtered = [...filtered].sort((a, b) => a.pricePerHour - b.pricePerHour);
  else if (type === 'nearest') filtered = [...filtered].sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));

  renderCards(filtered);
  addMapMarkers(filtered);
}

// ============================================
// SEARCH FUNCTIONALITY
// ============================================
document.getElementById('searchInput').addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase();
  const filtered = parkingData.filter(s =>
    s.name.toLowerCase().includes(query) ||
    s.address.toLowerCase().includes(query) ||
    s.features.some(f => f.toLowerCase().includes(query))
  );
  renderCards(filtered);
  addMapMarkers(filtered);
});

// ============================================
// MODAL - RESERVATION FLOW
// ============================================
function openModal(spotId) {
  selectedSpot = parkingData.find(s => s.id === spotId);
  selectedHours = 1;
  document.getElementById('modalTitle').textContent = `Reserve — ${selectedSpot.name}`;
  document.getElementById('modalOverlay').classList.add('active');
  document.querySelectorAll('.modal-step').forEach(s => s.classList.remove('active'));
  document.getElementById('step1').classList.add('active');
  updateSpotSummary();
  updatePriceCalc();
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
  selectedSpot = null;
}

function updateSpotSummary() {
  document.getElementById('spotSummary').innerHTML = `
    <strong>${selectedSpot.name}</strong><br>
    📍 ${selectedSpot.address}<br>
    🚗 ${selectedSpot.availableSpots} spots available &nbsp;|&nbsp;
    ⭐ ${selectedSpot.rating} rating<br>
    🏷️ Features: ${selectedSpot.features.join(', ')}
  `;
}

function updatePriceCalc() {
  const total = selectedSpot.pricePerHour * selectedHours;
  document.getElementById('hoursDisplay').textContent = selectedHours;
  document.getElementById('priceCalc').innerHTML = `
    💰 ₹${selectedSpot.pricePerHour}/hr × ${selectedHours} hr${selectedHours > 1 ? 's' : ''}
    = <strong>₹${total}</strong><br>
    <span style="color:#94a3b8;font-size:12px">+ ₹5 convenience fee</span>
  `;
}

function changeHours(delta) {
  selectedHours = Math.max(1, Math.min(12, selectedHours + delta));
  updatePriceCalc();
}

function goToPayment() {
  const name = document.getElementById('userName').value.trim();
  const car = document.getElementById('carNumber').value.trim();
  if (!name || !car) {
    alert('Please fill in your name and car number!');
    return;
  }
  const total = selectedSpot.pricePerHour * selectedHours + 5;
  document.getElementById('totalDisplay').innerHTML = `
    🏷️ ${selectedSpot.name}<br>
    ⏱️ Duration: ${selectedHours} hour${selectedHours > 1 ? 's' : ''}<br>
    👤 ${name} &nbsp;|&nbsp; 🚗 ${car}<br>
    <strong style="font-size:18px;color:#4f8ef7">Total: ₹${total}</strong>
  `;
  document.getElementById('step1').classList.remove('active');
  document.getElementById('step2').classList.add('active');
}

function selectPay(el) {
  document.querySelectorAll('.pay-option').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
}

function goBack() {
  document.getElementById('step2').classList.remove('active');
  document.getElementById('step1').classList.add('active');
}

function confirmPayment() {
  const bookingId = 'SP' + Math.random().toString(36).substr(2, 8).toUpperCase();
  const name = document.getElementById('userName').value.trim();
  const car = document.getElementById('carNumber').value.trim();
  const total = selectedSpot.pricePerHour * selectedHours + 5;

  document.getElementById('bookingId').textContent = `Booking ID: ${bookingId}`;
  document.getElementById('qrCode').innerHTML = `
    <img src="https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${bookingId}"
    alt="QR Code"/>
  `;
  document.getElementById('bookingDetails').innerHTML = `
    <strong>📍 Location:</strong> ${selectedSpot.name}<br>
    <strong>👤 Name:</strong> ${name}<br>
    <strong>🚗 Car:</strong> ${car}<br>
    <strong>⏱️ Duration:</strong> ${selectedHours} hour${selectedHours > 1 ? 's' : ''}<br>
    <strong>💰 Paid:</strong> ₹${total}<br>
    <strong>📅 Date:</strong> ${new Date().toLocaleString()}
  `;
  document.getElementById('step2').classList.remove('active');
  document.getElementById('step3').classList.add('active');
}

function getDirections() {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${selectedSpot.lat},${selectedSpot.lng}`;
  window.open(url, '_blank');
}

document.getElementById('modalOverlay').addEventListener('click', (e) => {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
});

setInterval(runAIPrediction, 60000);
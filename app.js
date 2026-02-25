document.addEventListener('DOMContentLoaded', () => {
    // --- State & DOM Elements ---
    const state = {
        step: 0,
        booking: {
            pickup: { text: '', lat: null, lng: null },
            dropoff: { text: '', lat: null, lng: null },
            pickupTime: { time: '', display: '' },
            customer: { name: '', phone: '' }
        },
        mapInitialized: false
    };

    // Leaflet Maps objects
    let map;
    let pickupMarker;
    let dropoffMarker;
    let tileLayer;
    let routingControl;

    // Steps
    const steps = [
        document.getElementById('step-0'),
        document.getElementById('step-1'),
        document.getElementById('step-2'),
        document.getElementById('step-3'),
        document.getElementById('step-4')
    ];

    // Progress
    const progressContainer = document.getElementById('progress-container');
    const progressSteps = document.getElementById('progress-steps').children;
    const progressText = document.getElementById('progress-text');

    // Autocomplete UI Elements
    const pickupSuggestions = document.getElementById('pickup-suggestions');
    const dropoffSuggestions = document.getElementById('dropoff-suggestions');

    // inputs
    const pickupInput = document.getElementById('pickup-input');
    const dropoffInput = document.getElementById('dropoff-input');
    const timeSelect = document.getElementById('time-select');
    const nameInput = document.getElementById('name-input');
    const phoneInput = document.getElementById('phone-input');

    // errors
    const pickupError = document.getElementById('pickup-error');
    const dropoffError = document.getElementById('dropoff-error');
    const timeError = document.getElementById('time-error');
    const nameError = document.getElementById('name-error');
    const phoneError = document.getElementById('phone-error');

    // Navigation Buttons
    document.getElementById('btn-start').addEventListener('click', () => goToStep(1));

    document.getElementById('btn-next-1').addEventListener('click', handleStep1Next);
    document.getElementById('btn-back-1').addEventListener('click', () => goToStep(0));

    document.getElementById('btn-next-2').addEventListener('click', handleStep2Next);
    document.getElementById('btn-back-2').addEventListener('click', () => goToStep(1));

    document.getElementById('btn-next-3').addEventListener('click', handleStep3Next);
    document.getElementById('btn-back-3').addEventListener('click', () => goToStep(2));

    document.getElementById('btn-home').addEventListener('click', resetApp);

    // Generate Time Options dynamically
    function generateTimeOptions() {
        timeSelect.innerHTML = '<option value="">選択してください</option>';

        const now = new Date();
        // 現在時刻の次の30分単位を開始時刻とする
        const currentMinutes = now.getMinutes();
        let addMinutes = 0;

        if (currentMinutes === 0 || currentMinutes === 30) {
            addMinutes = 0; // そのまま
        } else if (currentMinutes < 30) {
            addMinutes = 30 - currentMinutes;
        } else {
            addMinutes = 60 - currentMinutes;
        }

        const startTime = new Date(now.getTime() + addMinutes * 60000);
        const maxOptions = 12; // 30 mins * 12 = 6 hours

        for (let i = 0; i < maxOptions; i++) {
            const optionTime = new Date(startTime.getTime() + i * 30 * 60000);
            const h = optionTime.getHours().toString().padStart(2, '0');
            const m = optionTime.getMinutes().toString().padStart(2, '0');
            const timeStr = `${h}:${m}`;
            const displayStr = `${optionTime.getHours()}時${m}分`;

            const option = document.createElement('option');
            option.value = timeStr;
            option.textContent = displayStr;
            option.dataset.display = displayStr;
            timeSelect.appendChild(option);
        }
    }

    // Validation Functions
    function showError(inputEl, errorEl) {
        inputEl.classList.add('error-input');
        errorEl.classList.remove('hidden');
    }

    function hideError(inputEl, errorEl) {
        inputEl.classList.remove('error-input');
        errorEl.classList.add('hidden');
    }

    function handleStep1Next() {
        let isValid = true;

        // Pickup validation
        const pVal = pickupInput.value.trim();
        if (!pVal) {
            showError(pickupInput, pickupError);
            isValid = false;
        } else {
            hideError(pickupInput, pickupError);
            // If autocomplete didn't set the text (manual typing fallback)
            state.booking.pickup.text = pVal;
        }

        // Dropoff validation
        const dVal = dropoffInput.value.trim();
        if (!dVal) {
            showError(dropoffInput, dropoffError);
            isValid = false;
        } else {
            hideError(dropoffInput, dropoffError);
            state.booking.dropoff.text = dVal;
        }

        if (isValid) {
            generateTimeOptions(); // step2に進む時に時間選択肢を生成
            goToStep(2);
        } else {
            // Focus first error
            if (!pVal) pickupInput.focus();
            else dropoffInput.focus();
        }
    }

    function handleStep2Next() {
        const val = timeSelect.value;
        if (!val) {
            showError(timeSelect, timeError);
            timeSelect.focus();
        } else {
            hideError(timeSelect, timeError);
            const selectedOption = timeSelect.options[timeSelect.selectedIndex];
            state.booking.pickupTime.time = val;
            state.booking.pickupTime.display = selectedOption.dataset.display;
            goToStep(3);
        }
    }

    function handleStep3Next() {
        let isValid = true;

        // Name
        const nameVal = nameInput.value.trim();
        if (!nameVal) {
            showError(nameInput, nameError);
            isValid = false;
        } else {
            hideError(nameInput, nameError);
            state.booking.customer.name = nameVal;
        }

        // Phone: remove hyphens and check digits length (10 or 11)
        const phoneVal = phoneInput.value.trim();
        const digitsOnly = phoneVal.replace(/[^0-9]/g, '');
        if (digitsOnly.length < 10 || digitsOnly.length > 11) {
            showError(phoneInput, phoneError);
            isValid = false;
        } else {
            hideError(phoneInput, phoneError);
            state.booking.customer.phone = phoneVal;
        }

        if (isValid) {
            finalizeBooking();
            goToStep(4);
        } else {
            if (!nameVal) nameInput.focus();
            else phoneInput.focus();
        }
    }

    // Step Navigation logic
    function goToStep(stepIndex) {
        // Hide all steps
        steps.forEach(s => s.classList.remove('active'));
        // Show target step
        steps[stepIndex].classList.add('active');

        state.step = stepIndex;
        updateProgress(stepIndex);

        // Special handling per step
        if (stepIndex === 1 && !state.mapInitialized) {
            initLeafletMap();
        } else if (stepIndex === 1 && state.mapInitialized && map) {
            // Leaflet requires invalidation when container becomes visible
            setTimeout(() => {
                map.invalidateSize();
            }, 100);
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function updateProgress(stepIndex) {
        if (stepIndex === 0 || stepIndex === 4) {
            progressContainer.classList.add('hidden');
        } else {
            progressContainer.classList.remove('hidden');
            progressText.textContent = `ステップ ${stepIndex}/3`;

            Array.from(progressSteps).forEach((dot, idx) => {
                if (idx < stepIndex) {
                    dot.classList.add('active');
                } else {
                    dot.classList.remove('active');
                }
            });
        }
    }

    // Finalize Booking (Save to LocalStorage)
    function finalizeBooking() {
        const bookingId = `R-${getDateString()}-${state.booking.pickupTime.time.replace(':', '')}-${Math.floor(Math.random() * 10000)}`;

        const bookingData = {
            id: bookingId,
            createdAt: new Date().toISOString(),
            status: 'booked',
            pickup: state.booking.pickup,
            dropoff: state.booking.dropoff,
            pickupTime: state.booking.pickupTime,
            customer: state.booking.customer
        };

        // Save to LocalStorage
        let history = [];
        try {
            const histStr = localStorage.getItem('daiko_booking_history');
            if (histStr) history = JSON.parse(histStr);
        } catch (e) {
            console.error('Failed to parse history', e);
        }

        history.unshift(bookingData); // add to top
        localStorage.setItem('daiko_booking_history', JSON.stringify(history));

        // Update UI in Step 4
        document.getElementById('result-time').textContent = state.booking.pickupTime.display;
        document.getElementById('result-pickup').textContent = state.booking.pickup.text;
        document.getElementById('result-dropoff').textContent = state.booking.dropoff.text;
        document.getElementById('result-name').textContent = state.booking.customer.name;
        document.getElementById('result-phone').textContent = state.booking.customer.phone;
    }

    function getDateString() {
        const now = new Date();
        const y = now.getFullYear();
        const m = (now.getMonth() + 1).toString().padStart(2, '0');
        const d = now.getDate().toString().padStart(2, '0');
        return `${y}${m}${d}`;
    }

    function resetApp() {
        state.booking = {
            pickup: { text: '', lat: null, lng: null },
            dropoff: { text: '', lat: null, lng: null },
            pickupTime: { time: '', display: '' },
            customer: { name: '', phone: '' }
        };

        // Reset Inputs
        pickupInput.value = '';
        dropoffInput.value = '';
        timeSelect.value = '';
        nameInput.value = '';
        phoneInput.value = '';

        // Clear Maps markers if exists
        if (pickupMarker && map) {
            map.removeLayer(pickupMarker);
            pickupMarker = null;
        }
        if (dropoffMarker && map) {
            map.removeLayer(dropoffMarker);
            dropoffMarker = null;
        }
        if (routingControl && map) {
            map.removeControl(routingControl);
            routingControl = null;
        }
        if (map) {
            map.setView([35.681236, 139.767125], 11); // Tokyo
        }

        goToStep(0);
    }

    // Input listeners to hide errors on type
    [
        { input: pickupInput, error: pickupError },
        { input: dropoffInput, error: dropoffError },
        { input: timeSelect, error: timeError, event: 'change' },
        { input: nameInput, error: nameError },
        { input: phoneInput, error: phoneError }
    ].forEach(({ input, error, event = 'input' }) => {
        input.addEventListener(event, () => hideError(input, error));
    });

    // --- Leaflet & Nominatim Autocomplete Logic ---
    let autocompleteTimeout;

    // Autocomplete listeners
    pickupInput.addEventListener('input', (e) => {
        handleAutocompleteInput(e.target.value, pickupSuggestions, 'pickup');
    });

    dropoffInput.addEventListener('input', (e) => {
        handleAutocompleteInput(e.target.value, dropoffSuggestions, 'dropoff');
    });

    // Close suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.autocomplete-container')) {
            pickupSuggestions.classList.add('hidden');
            dropoffSuggestions.classList.add('hidden');
        }
    });

    function handleAutocompleteInput(query, suggestionsContainer, type) {
        clearTimeout(autocompleteTimeout);
        suggestionsContainer.innerHTML = '';

        if (!query.trim() || query.length < 2) {
            suggestionsContainer.classList.add('hidden');
            return;
        }

        // debounce 500ms APIを叩きすぎないようにする
        autocompleteTimeout = setTimeout(() => {
            fetchNominatim(query, suggestionsContainer, type);
        }, 500);
    }

    async function fetchNominatim(query, suggestionsContainer, type) {
        try {
            // 日本国内中心に検索するため countrycodes=jp を指定
            const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&countrycodes=jp&limit=5`;
            const response = await fetch(url, {
                headers: {
                    'Accept-Language': 'ja'
                }
            });
            const data = await response.json();

            renderSuggestions(data, suggestionsContainer, type);
        } catch (error) {
            console.error('Nominatim search error:', error);
            suggestionsContainer.classList.add('hidden');
        }
    }

    function renderSuggestions(results, container, type) {
        container.innerHTML = '';

        if (results.length === 0) {
            container.classList.add('hidden');
            return;
        }

        results.forEach(place => {
            const li = document.createElement('li');

            // Format name nicely
            let mainName = place.name || (place.address && (place.address.city || place.address.town || place.address.village));
            let subName = resultAddressFormatter(place.address);

            li.innerHTML = `
                <span class="suggestion-main">${mainName || place.display_name.split(',')[0]}</span>
                <span class="suggestion-sub">${subName || place.display_name}</span>
            `;

            li.addEventListener('click', () => {
                selectPlace(place, type, container);
            });

            container.appendChild(li);
        });

        container.classList.remove('hidden');
    }

    function resultAddressFormatter(address) {
        if (!address) return '';
        const parts = [];
        if (address.province) parts.push(address.province);
        if (address.city || address.town || address.village) parts.push(address.city || address.town || address.village);
        if (address.suburb) parts.push(address.suburb);
        if (address.neighbourhood) parts.push(address.neighbourhood);
        return parts.join(' ');
    }

    function selectPlace(place, type, container) {
        const lat = parseFloat(place.lat);
        const lon = parseFloat(place.lon);
        const displayName = place.name || place.display_name.split(',')[0];

        // Update input and state
        if (type === 'pickup') {
            pickupInput.value = displayName;
            state.booking.pickup = { text: displayName, lat, lng: lon };
            hideError(pickupInput, pickupError);
        } else {
            dropoffInput.value = displayName;
            state.booking.dropoff = { text: displayName, lat, lng: lon };
            hideError(dropoffInput, dropoffError);
        }

        container.classList.add('hidden');
        updateMapMarkers();
    }

    function initLeafletMap() {
        const mapEl = document.getElementById('map');
        if (!mapEl) return;

        // Default: Tokyo
        const defaultLocation = [35.681236, 139.767125];

        // Leaflet init
        map = L.map('map', {
            zoomControl: true,
            attributionControl: true
        }).setView(defaultLocation, 11);

        // Add OpenStreetMap tiles
        tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(map);

        state.mapInitialized = true;
    }

    function updateMapMarkers() {
        if (!map) return;

        const bounds = [];

        // Remove existing markers
        if (pickupMarker) map.removeLayer(pickupMarker);
        if (dropoffMarker) map.removeLayer(dropoffMarker);

        // Add Pickup Marker
        if (state.booking.pickup.lat && state.booking.pickup.lng) {
            const pos = [state.booking.pickup.lat, state.booking.pickup.lng];

            // Create a custom colored icon using default leaflet structure (greenish for our app theme)
            const pickupIcon = L.divIcon({
                className: 'custom-div-icon',
                html: `<div style="background-color: var(--color-primary); width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; color:white; font-size:10px; font-weight:bold;">出</div>`,
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });

            pickupMarker = L.marker(pos, { icon: pickupIcon }).bindPopup('出発地').addTo(map);
            bounds.push(pos);
        }

        // Add Dropoff Marker
        if (state.booking.dropoff.lat && state.booking.dropoff.lng) {
            const pos = [state.booking.dropoff.lat, state.booking.dropoff.lng];

            const dropoffIcon = L.divIcon({
                className: 'custom-div-icon',
                html: `<div style="background-color: #f57c00; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; color:white; font-size:10px; font-weight:bold;">目</div>`,
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });

            dropoffMarker = L.marker(pos, { icon: dropoffIcon }).bindPopup('目的地').addTo(map);
            bounds.push(pos);
        }

        // Add Routing if both exist, otherwise just use markers
        if (state.booking.pickup.lat && state.booking.dropoff.lat) {
            if (routingControl) map.removeControl(routingControl);

            routingControl = L.Routing.control({
                waypoints: [
                    L.latLng(state.booking.pickup.lat, state.booking.pickup.lng),
                    L.latLng(state.booking.dropoff.lat, state.booking.dropoff.lng)
                ],
                router: L.Routing.osrmv1({
                    serviceUrl: 'https://router.project-osrm.org/route/v1'
                }),
                lineOptions: {
                    styles: [{ color: '#2e7d32', opacity: 0.8, weight: 5 }]
                },
                createMarker: function () { return null; }, // デフォルトのマーカーを非表示にする
                show: false, // ルート詳細のパネルを非表示にする
                addWaypoints: false,
                draggableWaypoints: false,
                fitSelectedRoutes: true
            }).addTo(map);

            // Hide the default routing instructions box
            setTimeout(() => {
                const routingContainer = document.querySelector('.leaflet-routing-container');
                if (routingContainer) {
                    routingContainer.style.display = 'none';
                }
            }, 100);

        } else {
            // Adjust map bounds if routing is not active
            if (bounds.length > 0) {
                if (bounds.length === 2) {
                    map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50], maxZoom: 16 });
                } else {
                    map.setView(bounds[0], 15);
                }
            }
        }
    }
});

// Initialize map
const map = L.map('map').setView([51.505, -0.09], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

let markers = [];
let services = [];

// Get user's location
if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            map.setView([latitude, longitude], 13);
            loadServices(latitude, longitude);
        },
        () => {
            // Default to London if geolocation fails
            loadServices(51.505, -0.09);
        }
    );
} else {
    loadServices(51.505, -0.09);
}

// Load services from API
function loadServices(lat, lng) {
    const category = document.getElementById('categoryFilter').value;
    fetch(`/api/services?lat=${lat}&lng=${lng}&category=${category}`)
        .then(response => response.json())
        .then(data => {
            services = data;
            displayServices(data);
            addMarkersToMap(data);
        })
        .catch(error => console.error('Error loading services:', error));
}

// Display services in the sidebar
function displayServices(services) {
    const servicesList = document.getElementById('servicesList');
    
    if (services.length === 0) {
        servicesList.innerHTML = '<div class="alert alert-info">No services found in this area.</div>';
        return;
    }
    
    servicesList.innerHTML = '';
    
    services.forEach(service => {
        const stars = '★'.repeat(Math.round(service.avg_rating || 0)) + 
                     '☆'.repeat(5 - Math.round(service.avg_rating || 0));
        
        const serviceCard = document.createElement('div');
        serviceCard.className = 'service-card p-3 bg-white';
        serviceCard.innerHTML = `
            <h5>${service.title}</h5>
            <p class="mb-1 text-muted">${service.description?.substring(0, 60) || 'No description'}...</p>
            <div class="d-flex justify-content-between align-items-center mt-2">
                <span class="badge bg-primary">${service.category}</span>
                <span class="text-success">${service.rate}</span>
            </div>
            <div class="rating mt-2">
                <span class="stars">${stars}</span>
                <small class="text-muted">(${service.review_count || 0} reviews)</small>
            </div>
        `;
        
        serviceCard.addEventListener('click', () => showServiceDetails(service));
        servicesList.appendChild(serviceCard);
    });
}

// Add markers to the map
function addMarkersToMap(services) {
    // Clear existing markers
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];
    
    services.forEach(service => {
        if (service.lat && service.lng) {
            const marker = L.marker([service.lat, service.lng]).addTo(map);
            
            const popupContent = `
                <div style="min-width: 200px">
                    <h4>${service.title}</h4>
                    <p><strong>Category:</strong> ${service.category}</p>
                    <p><strong>Rate:</strong> ${service.rate}</p>
                    <p><strong>Provider:</strong> ${service.provider_name || 'Unknown'}</p>
                    <button onclick="showServiceDetails(${service.id})" class="btn btn-sm btn-primary mt-2 w-100">View Details</button>
                </div>
            `;
            
            marker.bindPopup(popupContent);
            markers.push(marker);
        }
    });
}

// Show service details
function showServiceDetails(service) {
    document.getElementById('serviceTitle').textContent = service.title;
    document.getElementById('serviceDescription').textContent = service.description || 'No description available';
    document.getElementById('serviceCategory').textContent = service.category;
    document.getElementById('serviceRate').textContent = service.rate;
    document.getElementById('serviceLocation').textContent = service.location;
    document.getElementById('serviceProvider').textContent = service.provider_name || 'Unknown';
    
    const stars = '★'.repeat(Math.round(service.avg_rating || 0)) + 
                 '☆'.repeat(5 - Math.round(service.avg_rating || 0));
    document.getElementById('serviceRating').textContent = stars;
    document.getElementById('reviewCount').textContent = `(${service.review_count || 0} reviews)`;
    
    document.getElementById('reviewServiceId').value = service.id;
    document.getElementById('serviceReviews').innerHTML = '<div class="text-center"><div class="spinner-border spinner-border-sm"></div> Loading reviews...</div>';
    
    // Load reviews for this service
    fetch(`/api/services/${service.id}/reviews`)
        .then(response => response.json())
        .then(reviews => {
            let reviewsHtml = '';
            if (reviews.length > 0) {
                reviews.forEach(review => {
                    const reviewStars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
                    reviewsHtml += `
                        <div class="border-bottom pb-2 mb-2">
                            <div class="stars">${reviewStars}</div>
                            <p class="mb-1">${review.comment}</p>
                            <small class="text-muted">By ${review.user_name || 'User ' + review.user_id}</small>
                        </div>
                    `;
                });
            } else {
                reviewsHtml = '<p>No reviews yet. Be the first to review!</p>';
            }
            document.getElementById('serviceReviews').innerHTML = reviewsHtml;
        })
        .catch(() => {
            document.getElementById('serviceReviews').innerHTML = '<p>Error loading reviews.</p>';
        });
    
    // Show the modal
    const modal = new bootstrap.Modal(document.getElementById('serviceModal'));
    modal.show();
}

// Register a new user
function registerUser() {
    const form = document.getElementById('registerForm');
    const formData = new FormData(form);
    
    fetch('/api/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(Object.fromEntries(formData))
    })
    .then(response => response.json())
    .then(data => {
        alert('Registration successful!');
        bootstrap.Modal.getInstance(document.getElementById('registerModal')).hide();
        form.reset();
    })
    .catch(error => {
        console.error('Error registering user:', error);
        alert('Registration failed. Please try again.');
    });
}

// Add a new service
function addService() {
    const form = document.getElementById('serviceForm');
    const formData = new FormData(form);
    
    fetch('/api/services', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(Object.fromEntries(formData))
    })
    .then(response => response.json())
    .then(data => {
        alert('Service added successfully!');
        bootstrap.Modal.getInstance(document.getElementById('addServiceModal')).hide();
        form.reset();
        
        // Reload services
        const center = map.getCenter();
        loadServices(center.lat, center.lng);
    })
    .catch(error => {
        console.error('Error adding service:', error);
        alert('Failed to add service. Please try again.');
    });
}

// Add a review
function addReview() {
    const form = document.getElementById('reviewForm');
    const formData = new FormData(form);
    const serviceId = document.getElementById('reviewServiceId').value;
    
    const reviewData = Object.fromEntries(formData);
    reviewData.serviceId = serviceId;
    
    fetch('/api/reviews', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(reviewData)
    })
    .then(response => response.json())
    .then(data => {
        alert('Review added successfully!');
        form.reset();
        
        // Reload service details
        const service = services.find(s => s.id == serviceId);
        if (service) showServiceDetails(service);
    })
    .catch(error => {
        console.error('Error adding review:', error);
        alert('Failed to add review. Please try again.');
    });
}

// Search functionality
document.getElementById('searchInput').addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const filteredServices = services.filter(service => 
        service.title.toLowerCase().includes(searchTerm) ||
        (service.description && service.description.toLowerCase().includes(searchTerm)) ||
        service.category.toLowerCase().includes(searchTerm)
    );
    displayServices(filteredServices);
});

// Category filter
document.getElementById('categoryFilter').addEventListener('change', () => {
    const center = map.getCenter();
    loadServices(center.lat, center.lng);
});
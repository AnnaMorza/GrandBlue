//const BACKEND_URL = 'http://10.93.27.18:80' // hardcoded for now
const BACKEND_URL = 'http://127.0.0.1:8080'
// --------------------------------------------------------
// GLOBAL UI FLOW & ACTIVE SESSION DETECTION
// --------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
    // Check if user is logged in to change the main navigation asset
    const navProfileZone = document.getElementById('nav-profile-zone');
    if (navProfileZone) {
        fetch(`${BACKEND_URL}/users/profile`, { credentials: 'include' })
            .then(res => res.ok ? res.json() : null)
            .then(user => {
                if (user) {
                    navProfileZone.innerHTML = `
                        <div class="profile" onclick="location.href='profile.html'" style="display: flex; align-items: center; justify-content: center; background: white; border-radius: 50%; width: 45px; height: 45px; cursor: pointer; color: #063E64; font-weight: bold;">
                            ${user.username.substring(0, 2).toUpperCase()}
                        </div>`;
                }
            }).catch(() => {/* Fallback silently to login link */});
    }

    // Initialize Image Processing Page Logic
    initImageWorkspace();

    // Initialize Auth Form Page Logic
    initAuthForms();

    // Initialize Profile Page Logic
    initProfileWorkspace();
});

// --------------------------------------------------------
// IMAGE PROCESSING PIPELINE
// --------------------------------------------------------
function initImageWorkspace() {
    const imageInput = document.getElementById('imageInput');
    const preview = document.getElementById('preview');
    const placeholder = document.getElementById('placeholder');
    const downloadBtn = document.getElementById('downloadBtn');
    const sliderContainer = document.getElementById('slider-container');
    const imageBefore = document.getElementById('image-before');
    const imageAfter = document.getElementById('image-after');
    const sliderLine = document.getElementById('slider-line');
    const uploadArea = document.querySelector('.upload-area');
    
    let originalFile = null;
    let processedUrl = null;
    let originalUrl = null;

    if (!imageInput || !downloadBtn) return;

    function initSlider() {
        if (!sliderLine) return;
        
        const container = sliderLine.parentElement;
        let isDragging = false;

        function updateSlider(x) {
            const rect = container.getBoundingClientRect();
            let percent = (x - rect.left) / rect.width;
            percent = Math.max(0, Math.min(1, percent));
            
            const percentStr = (percent * 100) + '%';
            imageAfter.style.clipPath = `inset(0 ${100 - percent * 100}% 0 0)`;
            sliderLine.style.left = percentStr;
        }

        sliderLine.addEventListener('mousedown', (e) => {
            isDragging = true;
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            updateSlider(e.clientX);
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
        });

        sliderLine.addEventListener('touchstart', (e) => {
            isDragging = true;
            e.preventDefault();
        });

        document.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            updateSlider(e.touches[0].clientX);
        });

        document.addEventListener('touchend', () => {
            isDragging = false;
        });
    }

    function resetUploadArea() {
        placeholder.style.display = 'block';
        preview.style.display = 'none';
        preview.src = '';
        sliderContainer.style.display = 'none';
        
        imageBefore.src = '';
        imageAfter.src = '';
        
        const btnText = downloadBtn.querySelector('.btn-text');
        if (btnText) {
            btnText.textContent = 'Download';
        }
        downloadBtn.disabled = true;
        downloadBtn.classList.remove('loading');
        
        imageInput.value = '';
        
        if (processedUrl) {
            URL.revokeObjectURL(processedUrl);
            processedUrl = null;
        }
        if (originalUrl) {
            URL.revokeObjectURL(originalUrl);
            originalUrl = null;
        }
    }

    // ===== FILE =====
    async function processFile(file) {
        if (!file) return;
        
        if (!file.type.startsWith('image/')) {
            alert('Please select an image file');
            return;
        }

        if (originalUrl) URL.revokeObjectURL(originalUrl);
        originalUrl = URL.createObjectURL(file);
        
        imageBefore.src = originalUrl;
        
        placeholder.style.display = 'block';
        
        sliderContainer.style.display = 'none';
        
        originalFile = file;

        const btnText = downloadBtn.querySelector('.btn-text');
        if (btnText) {
            btnText.textContent = 'Processing...';
        }
        downloadBtn.disabled = true;
        downloadBtn.classList.add('loading');

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch(`${BACKEND_URL}/image/process`, {
                method: 'POST',
                body: formData,
                credentials: 'include' 
            });

            if (!response.ok) {
                if (response.status === 429) {
                    throw new Error('Rate limit reached! Register or log in to clear restrictions.');
                }
                throw new Error('Machine Learning pipeline failed to process image.');
            }

            const imageBlob = await response.blob();
            if (processedUrl) URL.revokeObjectURL(processedUrl);
            processedUrl = URL.createObjectURL(imageBlob);

            imageAfter.src = processedUrl;
            
            sliderContainer.style.display = 'block';
            
            initSlider();
            
            downloadBtn.disabled = false;
            if (btnText) {
                btnText.textContent = '✓ Ready to Download';
            }

        } catch (error) {
            alert(error.message);
            if (btnText) {
                btnText.textContent = 'Upload Failed';
            }
            downloadBtn.disabled = true;
            
            placeholder.style.display = 'block';
        } finally {
            downloadBtn.classList.remove('loading');
        }
    }

    // ===== FILE CHOOSE =====
    imageInput.addEventListener('change', async e => {
        const file = e.target.files[0];
        if (!file) return;
        await processFile(file);
    });

    // ===== CONTAINER CLICK =====
    if (uploadArea) {
        uploadArea.addEventListener('click', function(e) {
            if (e.target === uploadArea || e.target === placeholder || e.target.closest('.upload-area')) {
                if (sliderContainer.style.display === 'block' || preview.style.display === 'block') {
                    resetUploadArea();
                }
                imageInput.click();
            }
        });
    }

    // ===== DOWNLOAD BUTTON =====
    downloadBtn.addEventListener('click', () => {
        if (processedUrl) {
            const link = document.createElement('a');
            link.href = processedUrl;
            link.download = 'processed_image.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            const btnText = downloadBtn.querySelector('.btn-text');
            if (btnText) {
                const originalText = btnText.textContent;
                btnText.textContent = '✓ Downloaded!';
                setTimeout(() => {
                    if (processedUrl) btnText.textContent = originalText;
                }, 2000);
            }
        }
    });

    window.resetUploadArea = resetUploadArea;
}

// --------------------------------------------------------
// AUTHENTICATION TAB ROUTING & INTERFACE HANDLERS
// --------------------------------------------------------
function initAuthForms() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (!loginForm || !registerForm) return;

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            if (tab === 'login') {
                loginForm.classList.add('active');
                registerForm.classList.remove('active');
            } else {
                loginForm.classList.remove('active');
                registerForm.classList.add('active');
            }
        });
    });

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        
        try {
            const response = await fetch(`${BACKEND_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username, password: password }),
                credentials: 'include'
            });

            if (!response.ok) throw new Error('Invalid username or password.');
            window.location.href = 'profile.html';
        } catch (error) {
            alert(error.message);
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-login').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        
        try {
            const response = await fetch(`${BACKEND_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });

            if (!response.ok) throw new Error('Registration details rejected.');

            alert('Registration Successful! Logging you in...');
            
            const loginResp = await fetch(`${BACKEND_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
                credentials: 'include'
            });

            if (loginResp.ok) window.location.href = 'profile.html';
        } catch (error) {
            alert(error.message);
        }
    });
}

// --------------------------------------------------------
// USER PROFILE MANAGEMENT
// --------------------------------------------------------
function initProfileWorkspace() {
    if (!window.location.pathname.endsWith('profile.html')) return;

    fetch(`${BACKEND_URL}/users/profile`, { credentials: 'include' })
        .then(res => {
            if (!res.ok) throw new Error('Not logged in');
            return res.json();
        })
        .then(data => {
            document.getElementById('profile-username').textContent = data.username;
            document.getElementById('profile-email').textContent = data.email;
            document.getElementById('profile-tier').textContent = "Premium Verified";
        })
        .catch(() => {
            window.location.href = 'auth.html';
        });

    document.getElementById('logoutBtn')?.addEventListener('click', async () => {
        await fetch(`${BACKEND_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
        window.location.href = 'index.html';
    });
}



// ===== LINK BUTTON =====
document.addEventListener('DOMContentLoaded', () => {
    const linkBtn = document.getElementById('linkBtn');
    if (linkBtn) {
        linkBtn.addEventListener('click', () => {
            const appLink = 'https://gitlab.pg.innopolis.university/d.chegaev/grandblue/-/jobs/163449/artifacts/file/android/app/build/outputs/apk/release/app-release.apk';
            
            window.open(appLink, '_blank');
            
        });
    }
});
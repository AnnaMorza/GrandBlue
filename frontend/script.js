const BACKEND_URL = 'http://10.93.27.18:80' // hardcoded for now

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
    let currentImageDataUrl = null;

    if (!imageInput || !downloadBtn) return;

    downloadBtn.innerHTML = '<span class="btn-text">Download</span><div class="spinner"></div>';

    imageInput.addEventListener('change', async e => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('Please select an image file');
            return;
        }

        downloadBtn.classList.add('loading');
        downloadBtn.disabled = true;
        const btnText = downloadBtn.querySelector('.btn-text');
        btnText.textContent = 'Processing...';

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
            if (currentImageDataUrl) URL.revokeObjectURL(currentImageDataUrl);
            currentImageDataUrl = URL.createObjectURL(imageBlob);

            preview.src = currentImageDataUrl;
            preview.style.display = 'block';
            placeholder.style.display = 'none';
            
            downloadBtn.disabled = false;
            btnText.textContent = '✓ Ready to Download';

        } catch (error) {
            alert(error.message);
            btnText.textContent = 'Upload Failed';
            downloadBtn.disabled = true;
        } finally {
            downloadBtn.classList.remove('loading');
        }
    });

    downloadBtn.addEventListener('click', () => {
        if (currentImageDataUrl) {
            const link = document.createElement('a');
            link.href = currentImageDataUrl;
            link.download = 'processed_image.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            const btnText = downloadBtn.querySelector('.btn-text');
            const originalText = btnText.textContent;
            btnText.textContent = '✓ Downloaded!';
            setTimeout(() => {
                if (currentImageDataUrl) btnText.textContent = originalText;
            }, 2000);
        }
    });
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

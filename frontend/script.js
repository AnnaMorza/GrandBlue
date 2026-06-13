const imageInput = document.getElementById('imageInput');
const preview = document.getElementById('preview');
const placeholder = document.getElementById('placeholder');
const downloadBtn = document.getElementById('downloadBtn');

let currentImageData = null;

if (downloadBtn) {
    downloadBtn.innerHTML = '<span class="btn-text">Download</span><div class="spinner"></div>';
}

if (imageInput && preview && placeholder) {
    imageInput.addEventListener('change', e => {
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

        const reader = new FileReader();
        
        reader.onload = function(event) {
            setTimeout(() => {
                downloadBtn.classList.remove('loading');
                downloadBtn.disabled = false;
                btnText.textContent = '✓ Ready to Download';
                
                preview.src = event.target.result;
                preview.style.display = 'block';
                placeholder.style.display = 'none';
                
                currentImageData = event.target.result;
            }, 2000);
        };
        
        reader.onerror = function() {
            alert('Error loading image');
            downloadBtn.classList.remove('loading');
            downloadBtn.disabled = true;
            btnText.textContent = 'Download';
        };
        
        reader.readAsDataURL(file);
    });
}

if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
        if (currentImageData) {
            const link = document.createElement('a');
            link.href = currentImageData;
            link.download = 'grandblue_image.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            const btnText = downloadBtn.querySelector('.btn-text');
            const originalText = btnText.textContent;
            btnText.textContent = '✓ Downloaded!';
            setTimeout(() => {
                if (currentImageData) {
                    btnText.textContent = originalText;
                }
            }, 2000);
        }
    });
}

const tabBtns = document.querySelectorAll('.tab-btn');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

if (tabBtns.length > 0 && loginForm && registerForm) {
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

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        if (email.trim() !== '' && password.trim() !== '') {
            console.log('Login:', { email, password });
            window.location.href = 'profile.html';
        } else {
            alert('Please fill in all fields');
        }
    });

    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const login = document.getElementById('reg-login').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        
        if (login.trim() !== '' && email.trim() !== '' && password.trim() !== '') {
            console.log('Register:', { login, email, password });
            window.location.href = 'profile.html';
        } else {
            alert('Please fill in all fields');
        }
    });
}
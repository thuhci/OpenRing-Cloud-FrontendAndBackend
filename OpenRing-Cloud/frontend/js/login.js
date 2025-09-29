class AuthManager {
    constructor() {
        this.apiBase = window.location.origin + '/api';
        this.isRegisterMode = false;
        this.init();
    }

    init() {
        // 检查是否已经登录
        const token = localStorage.getItem('auth_token');
        if (token) {
            this.verifyToken(token);
        }

        this.setupEventListeners();
    }

    setupEventListeners() {
        // 表单切换
        document.getElementById('toggle-link').addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleForm();
        });

        // 登录表单提交
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        // 注册表单提交
        document.getElementById('register-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });
    }

    toggleForm() {
        this.isRegisterMode = !this.isRegisterMode;
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        const title = document.getElementById('form-title');
        const subtitle = document.getElementById('form-subtitle');
        const toggleText = document.getElementById('toggle-text');
        const toggleLink = document.getElementById('toggle-link');

        if (this.isRegisterMode) {
            loginForm.style.display = 'none';
            registerForm.style.display = 'block';
            title.textContent = '注册账户';
            subtitle.textContent = '创建您的OpenRing账户';
            toggleText.textContent = '已有账户？';
            toggleLink.textContent = '立即登录';
        } else {
            loginForm.style.display = 'block';
            registerForm.style.display = 'none';
            title.textContent = '登录账户';
            subtitle.textContent = '请输入您的账户信息';
            toggleText.textContent = '还没有账户？';
            toggleLink.textContent = '立即注册';
        }

        this.clearMessages();
    }

    async handleLogin() {
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        if (!email || !password) {
            this.showError('请填写所有必填字段');
            return;
        }

        this.setLoading(true);
        this.clearMessages();

        try {
            const response = await fetch(`${this.apiBase}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.showSuccess('登录成功！正在跳转...');
                localStorage.setItem('auth_token', data.data.token);
                localStorage.setItem('user_info', JSON.stringify(data.data.user));

                setTimeout(() => {
                    window.location.href = '/';
                }, 1000);
            } else {
                this.showError(data.message || '登录失败，请重试');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showError('网络错误，请检查连接');
        } finally {
            this.setLoading(false);
        }
    }

    async handleRegister() {
        const email = document.getElementById('reg-email').value;
        const username = document.getElementById('reg-username').value;
        const password = document.getElementById('reg-password').value;
        const passwordConfirm = document.getElementById('reg-password-confirm').value;

        if (!email || !password) {
            this.showError('请填写所有必填字段');
            return;
        }

        if (password !== passwordConfirm) {
            this.showError('两次输入的密码不一致');
            return;
        }

        if (password.length < 6) {
            this.showError('密码至少需要6位字符');
            return;
        }

        this.setLoading(true);
        this.clearMessages();

        try {
            const response = await fetch(`${this.apiBase}/auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, username, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.showSuccess('注册成功！正在跳转...');
                localStorage.setItem('auth_token', data.data.token);
                localStorage.setItem('user_info', JSON.stringify(data.data.user));

                setTimeout(() => {
                    window.location.href = '/';
                }, 1000);
            } else {
                this.showError(data.message || '注册失败，请重试');
            }
        } catch (error) {
            console.error('Register error:', error);
            this.showError('网络错误，请检查连接');
        } finally {
            this.setLoading(false);
        }
    }

    async verifyToken(token) {
        try {
            const response = await fetch(`${this.apiBase}/auth/verify`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                // 已经登录，跳转到主页
                window.location.href = '/';
            } else {
                // Token无效，清除本地存储
                localStorage.removeItem('auth_token');
                localStorage.removeItem('user_info');
            }
        } catch (error) {
            console.error('Token verification error:', error);
            localStorage.removeItem('auth_token');
            localStorage.removeItem('user_info');
        }
    }

    showError(message) {
        const errorDiv = document.getElementById('error-message');
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
        document.getElementById('success-message').style.display = 'none';
    }

    showSuccess(message) {
        const successDiv = document.getElementById('success-message');
        successDiv.textContent = message;
        successDiv.style.display = 'block';
        document.getElementById('error-message').style.display = 'none';
    }

    clearMessages() {
        document.getElementById('error-message').style.display = 'none';
        document.getElementById('success-message').style.display = 'none';
    }

    setLoading(loading) {
        const loadingDiv = document.getElementById('loading');
        const submitButtons = document.querySelectorAll('.login-btn');

        if (loading) {
            loadingDiv.style.display = 'block';
            submitButtons.forEach(btn => btn.disabled = true);
        } else {
            loadingDiv.style.display = 'none';
            submitButtons.forEach(btn => btn.disabled = false);
        }
    }
}

// 初始化登录管理器
document.addEventListener('DOMContentLoaded', () => {
    new AuthManager();
});
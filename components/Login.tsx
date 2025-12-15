import React, { useState } from 'react';
import { User } from '../types';
import { fetchUsers, saveUser } from '../services/firebaseService';

interface LoginProps {
    onLogin: (user: User) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
    const [isRegistering, setIsRegistering] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Default Admin Credentials
    const ADMIN_EMAIL = 'admin@imagevault.com';
    const ADMIN_PASS = 'admin123';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const users = await fetchUsers();

            // Special Logic: Default Admin Bootstrapping
            if (!isRegistering && email === ADMIN_EMAIL && password === ADMIN_PASS) {
                const existingAdmin = users.find(u => u.email === ADMIN_EMAIL);
                if (existingAdmin) {
                    onLogin(existingAdmin);
                } else {
                    // Create the default admin if it doesn't exist yet
                    const newAdmin: User = {
                        name: 'Administrator',
                        email: ADMIN_EMAIL,
                        password: ADMIN_PASS,
                        role: 'admin'
                    };
                    await saveUser(newAdmin);
                    onLogin(newAdmin);
                }
                setLoading(false);
                return;
            }

            if (isRegistering) {
                // Check if email exists
                if (users.find(u => u.email === email)) {
                    setError("Email đã tồn tại.");
                    setLoading(false);
                    return;
                }

                const newUser: User = {
                    name,
                    email,
                    password,
                    role: 'user' // Default role
                };
                await saveUser(newUser);
                onLogin(newUser);
            } else {
                // Login logic
                const user = users.find(u => u.email === email && u.password === password);
                if (user) {
                    onLogin(user);
                } else {
                    setError("Email hoặc mật khẩu không chính xác.");
                }
            }
        } catch (err) {
            setError("Đã xảy ra lỗi kết nối.");
        } finally {
            setLoading(false);
        }
    };

    const fillAdmin = () => {
        setEmail(ADMIN_EMAIL);
        setPassword(ADMIN_PASS);
        setIsRegistering(false);
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden">
                <div className="bg-primary p-8 text-center">
                    <div className="mx-auto bg-white/20 w-16 h-16 rounded-full flex items-center justify-center mb-4 backdrop-blur-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                    </div>
                    <h2 className="text-3xl font-bold text-white">ImageVault</h2>
                    <p className="text-indigo-200 mt-2">Đăng nhập để tiếp tục</p>
                </div>

                <div className="p-8">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {isRegistering && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Họ và Tên</label>
                                <input 
                                    type="text" 
                                    required 
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Nguyễn Văn A"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                            <input 
                                type="email" 
                                required 
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="email@example.com"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
                            <input 
                                type="password" 
                                required 
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                            />
                        </div>

                        {error && (
                            <div className="text-red-500 text-sm bg-red-50 p-3 rounded-lg flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <button 
                            type="submit" 
                            disabled={loading}
                            className="w-full bg-primary text-white font-bold py-3 rounded-xl hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-500/30 disabled:opacity-70"
                        >
                            {loading ? "Đang xử lý..." : (isRegistering ? "Đăng ký tài khoản" : "Đăng nhập")}
                        </button>
                    </form>

                    {!isRegistering && (
                        <div 
                            onClick={fillAdmin}
                            className="mt-4 bg-yellow-50 border border-yellow-200 p-3 rounded-lg cursor-pointer hover:bg-yellow-100 transition-colors"
                        >
                            <div className="text-xs text-yellow-800 font-bold uppercase mb-1">Tài khoản Admin Mặc định</div>
                            <div className="text-sm text-gray-700 flex justify-between">
                                <span>Email: <span className="font-mono font-bold">admin@imagevault.com</span></span>
                            </div>
                            <div className="text-sm text-gray-700 flex justify-between">
                                <span>Pass: <span className="font-mono font-bold">admin123</span></span>
                                <span className="text-xs text-primary underline">Sử dụng</span>
                            </div>
                        </div>
                    )}

                    <div className="mt-6 text-center">
                        <button 
                            onClick={() => { setIsRegistering(!isRegistering); setError(''); }}
                            className="text-sm text-gray-500 hover:text-primary transition-colors font-medium"
                        >
                            {isRegistering ? "Đã có tài khoản? Đăng nhập ngay" : "Chưa có tài khoản? Đăng ký mới"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
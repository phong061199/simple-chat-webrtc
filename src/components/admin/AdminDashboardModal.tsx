import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit2,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar } from '../common/Avatar';
import { apiUrl } from '../../utils/apiClient';
import { User } from '../../types';

interface AdminUser extends User {
  isBlocked: boolean;
  createdAt?: string;
}

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({ open, onClose }) => {
  const { currentUser, authToken, showToast } = useApp();
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<'all' | 'admin' | 'user' | 'blocked'>('all');

  // Form thêm user mới
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [newDept, setNewDept] = useState('Chung');
  const [formError, setFormError] = useState<string | null>(null);

  // Form đổi mật khẩu user
  const [changePassUser, setChangePassUser] = useState<AdminUser | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');
  const [passError, setPassError] = useState<string | null>(null);

  // Fetch users
  const fetchUsers = async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/admin/users'), {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setUsersList(data.users || []);
      } else {
        showToast(data.error || 'Không thể tải danh sách tài khoản.');
      }
    } catch {
      showToast('Lỗi kết nối khi tải danh sách.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchUsers();
    }
  }, [open, authToken]);

  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      if (filterRole === 'admin' && u.role !== 'admin' && u.role !== 'Quản trị viên') return false;
      if (filterRole === 'user' && (u.role === 'admin' || u.role === 'Quản trị viên')) return false;
      if (filterRole === 'blocked' && !u.isBlocked) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [usersList, filterRole, search]);

  const stats = useMemo(() => {
    const total = usersList.length;
    const admins = usersList.filter((u) => u.role === 'admin' || u.role === 'Quản trị viên').length;
    const blocked = usersList.filter((u) => u.isBlocked).length;
    const active = total - blocked;
    return { total, admins, blocked, active };
  }, [usersList]);

  // Handle Tạo User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) {
      setFormError('Vui lòng điền đầy đủ các trường.');
      return;
    }
    if (newPassword.length < 6) {
      setFormError('Mật khẩu tối thiểu 6 ký tự.');
      return;
    }

    try {
      const res = await fetch(apiUrl('/api/admin/users'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          role: newRole,
          department: newDept,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`Đã tạo thành công tài khoản cho ${newName}!`);
        setShowAddModal(false);
        setNewName('');
        setNewEmail('');
        setNewPassword('');
        fetchUsers();
      } else {
        setFormError(data.error || 'Không thể tạo tài khoản.');
      }
    } catch {
      setFormError('Lỗi kết nối máy chủ.');
    }
  };

  // Handle Khóa / Mở khóa
  const handleToggleBlock = async (u: AdminUser) => {
    if (u.id === currentUser.id) {
      showToast('Không thể tự khóa tài khoản của chính mình.');
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${u.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isBlocked: !u.isBlocked }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(u.isBlocked ? `Đã mở khóa tài khoản ${u.name}` : `Đã khóa tài khoản ${u.name}`);
        fetchUsers();
      } else {
        showToast(data.error || 'Lỗi khi cập nhật trạng thái.');
      }
    } catch {
      showToast('Lỗi kết nối máy chủ.');
    }
  };

  // Handle Đổi Vai Trò
  const handleToggleRole = async (u: AdminUser) => {
    if (u.id === currentUser.id) {
      showToast('Không thể tự hạ quyền của chính mình.');
      return;
    }
    const nextRole = u.role === 'admin' || u.role === 'Quản trị viên' ? 'user' : 'admin';
    try {
      const res = await fetch(apiUrl(`/api/admin/users/${u.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`Đã đổi vai trò của ${u.name} thành ${nextRole === 'admin' ? 'Quản trị viên' : 'Thành viên'}`);
        fetchUsers();
      } else {
        showToast(data.error || 'Lỗi khi đổi quyền.');
      }
    } catch {
      showToast('Lỗi kết nối máy chủ.');
    }
  };

  // Handle Đổi Mật Khẩu
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changePassUser) return;
    setPassError(null);
    if (!newPasswordValue.trim() || newPasswordValue.length < 6) {
      setPassError('Mật khẩu mới tối thiểu 6 ký tự.');
      return;
    }

    try {
      const res = await fetch(apiUrl(`/api/admin/users/${changePassUser.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ newPassword: newPasswordValue }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`Đã đổi mật khẩu thành công cho ${changePassUser.name}!`);
        setChangePassUser(null);
        setNewPasswordValue('');
      } else {
        setPassError(data.error || 'Lỗi khi đổi mật khẩu.');
      }
    } catch {
      setPassError('Lỗi kết nối máy chủ.');
    }
  };

  // Handle Xóa User
  const handleDeleteUser = async (u: AdminUser) => {
    if (u.id === currentUser.id) {
      showToast('Không thể xóa tài khoản của chính mình.');
      return;
    }
    const confirmDelete = window.confirm(`Bạn có chắc chắn muốn xóa tài khoản "${u.name}" (${u.email})? Thao tác này không thể hoàn tác!`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(apiUrl(`/api/admin/users/${u.id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`Đã xóa tài khoản ${u.name}.`);
        fetchUsers();
      } else {
        showToast(data.error || 'Lỗi khi xóa tài khoản.');
      }
    } catch {
      showToast('Lỗi kết nối máy chủ.');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-hidden">
      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shadow-inner">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight">Trang Quản trị Hệ thống</h2>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-extrabold border border-indigo-500/30">
                  Admin Control Panel
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Quản lý danh sách người dùng, cấp quyền, tạo tài khoản và bảo mật hệ thống
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:p-6 bg-slate-50 border-b border-slate-200 shrink-0">
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500">Tổng tài khoản</div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{stats.total}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
            <div className="text-[11px] font-bold text-indigo-600">Quản trị viên (Admin)</div>
            <div className="text-xl font-black text-indigo-700 mt-0.5">{stats.admins}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
            <div className="text-[11px] font-bold text-emerald-600">Đang hoạt động</div>
            <div className="text-xl font-black text-emerald-700 mt-0.5">{stats.active}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
            <div className="text-[11px] font-bold text-rose-600">Tài khoản bị khóa</div>
            <div className="text-xl font-black text-rose-700 mt-0.5">{stats.blocked}</div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="p-4 sm:px-6 bg-white border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold text-slate-600">
              <button
                type="button"
                onClick={() => setFilterRole('all')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${filterRole === 'all' ? 'bg-white text-indigo-600 shadow-2xs' : ''}`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setFilterRole('admin')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${filterRole === 'admin' ? 'bg-white text-indigo-600 shadow-2xs' : ''}`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => setFilterRole('user')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${filterRole === 'user' ? 'bg-white text-indigo-600 shadow-2xs' : ''}`}
              >
                Thành viên
              </button>
              <button
                type="button"
                onClick={() => setFilterRole('blocked')}
                className={`px-2.5 py-1 rounded-lg transition-colors ${filterRole === 'blocked' ? 'bg-white text-rose-600 shadow-2xs' : ''}`}
              >
                Bị khóa
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchUsers}
              disabled={loading}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              title="Làm mới danh sách"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Thêm tài khoản mới</span>
            </button>
          </div>
        </div>

        {/* User Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-extrabold sticky top-0 border-b border-slate-200 z-10">
              <tr>
                <th className="py-3 px-4 sm:px-6">Người dùng</th>
                <th className="py-3 px-3">Vai trò</th>
                <th className="py-3 px-3">Trạng thái</th>
                <th className="py-3 px-3 hidden sm:table-cell">Phòng ban</th>
                <th className="py-3 px-4 sm:px-6 text-right">Thao tác quản trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">
                    {loading ? 'Đang tải dữ liệu...' : 'Không tìm thấy người dùng nào.'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isAdmin = u.role === 'admin' || u.role === 'Quản trị viên';
                  const isCurrent = u.id === currentUser.id;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <Avatar user={u} size="md" />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-700 text-[9px] font-bold">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            isAdmin
                              ? 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <Shield className="w-3 h-3" />
                          {isAdmin ? 'Quản trị viên' : 'Thành viên'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {u.isBlocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                            <Lock className="w-3 h-3" /> Đã khóa
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                            <Check className="w-3 h-3" /> Hoạt động
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 hidden sm:table-cell text-slate-600 font-medium">
                        {u.department || 'Chung'}
                      </td>
                      <td className="py-3 px-4 sm:px-6 text-right">
                        <div className="inline-flex items-center gap-1">
                          {/* Đổi mật khẩu */}
                          <button
                            type="button"
                            onClick={() => {
                              setChangePassUser(u);
                              setNewPasswordValue('');
                              setPassError(null);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-indigo-600 transition-colors"
                            title="Đặt lại mật khẩu"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>

                          {/* Đổi quyền Admin / User */}
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => handleToggleRole(u)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isCurrent
                                ? 'opacity-30 cursor-not-allowed'
                                : 'hover:bg-indigo-50 text-slate-500 hover:text-indigo-600'
                            }`}
                            title={isAdmin ? 'Hạ xuống Thành viên' : 'Nâng cấp lên Quản trị viên'}
                          >
                            <ShieldAlert className="w-4 h-4" />
                          </button>

                          {/* Khóa / Mở khóa */}
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => handleToggleBlock(u)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isCurrent
                                ? 'opacity-30 cursor-not-allowed'
                                : u.isBlocked
                                  ? 'hover:bg-emerald-50 text-rose-600 hover:text-emerald-600'
                                  : 'hover:bg-rose-50 text-slate-500 hover:text-rose-600'
                            }`}
                            title={u.isBlocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          >
                            {u.isBlocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                          </button>

                          {/* Xóa tài khoản */}
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => handleDeleteUser(u)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isCurrent
                                ? 'opacity-30 cursor-not-allowed'
                                : 'hover:bg-rose-50 text-slate-400 hover:text-rose-600'
                            }`}
                            title="Xóa vĩnh viễn tài khoản"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Modal Tạo User Mới */}
        {showAddModal && (
          <div className="fixed inset-0 z-60 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white flex items-center justify-between">
                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                  <UserPlus className="w-4 h-4" /> Thêm tài khoản người dùng
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateUser} className="p-6 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Địa chỉ Email / Gmail <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="VD: nguyenvana@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mật khẩu khởi tạo <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-indigo-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Vai trò</label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as 'user' | 'admin')}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 outline-none focus:bg-white focus:border-indigo-500"
                    >
                      <option value="user">Thành viên</option>
                      <option value="admin">Quản trị viên</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Phòng ban</label>
                    <input
                      type="text"
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      placeholder="VD: Kỹ thuật / Kinh doanh"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 outline-none focus:bg-white focus:border-indigo-500"
                    />
                  </div>
                </div>

                {formError && (
                  <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200 font-semibold">
                    {formError}
                  </p>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs"
                  >
                    Tạo tài khoản
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Đặt lại Mật Khẩu */}
        {changePassUser && (
          <div className="fixed inset-0 z-60 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 bg-gradient-to-r from-slate-900 to-indigo-900 text-white flex items-center justify-between">
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-400" /> Đặt lại mật khẩu
                </h3>
                <button
                  type="button"
                  onClick={() => setChangePassUser(null)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleChangePassword} className="p-5 space-y-3.5">
                <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  Người dùng: <strong className="text-slate-900">{changePassUser.name}</strong> ({changePassUser.email})
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu mới</label>
                  <input
                    type="password"
                    value={newPasswordValue}
                    onChange={(e) => setNewPasswordValue(e.target.value)}
                    placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-indigo-500"
                    autoFocus
                    required
                  />
                </div>

                {passError && (
                  <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200 font-semibold">
                    {passError}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setChangePassUser(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs"
                  >
                    Lưu mật khẩu
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

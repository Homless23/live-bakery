export default function StaffTab({
  staff,
  currentUserId,
  newStaff,
  setNewStaff,
  resetTarget,
  setResetTarget,
  resetPassword,
  setResetPassword,
  onAddStaff,
  onToggleStaff,
  onResetPassword,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={onAddStaff}
        className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3 h-fit"
      >
        <h3 className="font-bold text-[#1C1917]">Add Team Member</h3>
        <input
          type="text"
          placeholder="Full Name"
          value={newStaff.name}
          onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
          required
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
        />
        <input
          type="email"
          placeholder="Email"
          value={newStaff.email}
          onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
          required
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
        />
        <input
          type="password"
          placeholder="Password (min 6 chars)"
          value={newStaff.password}
          onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
          required
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
        />
        <select
          value={newStaff.role}
          onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
        >
          <option value="Waiter">Waiter</option>
          <option value="Kitchen">Kitchen</option>
          <option value="Admin">Manager</option>
        </select>
        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold"
        >
          Add Member
        </button>
      </form>

      <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
        <h3 className="font-bold text-[#1C1917] mb-3">Team Members</h3>
        <div className="divide-y divide-slate-100">
          {staff.map((m) => (
            <div key={m._id} className="py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-sm text-[#1C1917]">
                    {m.name}{' '}
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 ml-1">
                      {m.role === 'Admin' ? 'Manager' : m.role}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(resetTarget?._id === m._id ? null : m);
                      setResetPassword('');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset Password
                  </button>
                  <button
                    onClick={() => onToggleStaff(m)}
                    disabled={m._id === currentUserId}
                    title={
                      m._id === currentUserId ? 'You cannot disable your own account' : undefined
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed ${
                      m.active ? 'bg-emerald-100 text-[#059669]' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {m.active ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              {resetTarget?._id === m._id && (
                <form onSubmit={onResetPassword} className="flex items-center gap-2 pt-1">
                  <input
                    type="password"
                    placeholder="New password (min 6 chars)"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    minLength={6}
                    required
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-bold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(null);
                      setResetPassword('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

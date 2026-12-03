import {
  Search,
  Shield,
  ShieldOff,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { auth, db, functions } from "../../firebase.js";
import {
  getAllUsers,
  setUserAdministrator,
} from "../../services/firestore/userManagement.js";
import type { UserProfile } from "../../types/userProfile.js";

type RoleFilter = "all" | "student" | "admin";

function formatDate(value: UserProfile["createdAt"]): string {
  if (!value) {
    return "Unknown";
  }

  if (typeof value.toDate === "function") {
    return value.toDate().toLocaleDateString();
  }

  return "Unknown";
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [loading, setLoading] = useState(true);
  const [changingUid, setChangingUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadUsers() {
    setLoading(true);
    setError(null);

    try {
      const result = await getAllUsers(db);
      setUsers(result);
    } catch (err) {
      console.error("Unable to load users.", err);
      setError("Unable to load users. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesRole =
        roleFilter === "all" || user.role === roleFilter;

      if (!matchesRole) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return (
        user.name.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch) ||
        user.department.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [users, search, roleFilter]);

  const currentUserUid = auth.currentUser?.uid ?? null;

  async function handleRoleChange(
    user: UserProfile,
    makeAdmin: boolean,
  ) {
    if (user.uid === currentUserUid) {
      return;
    }

    const action = makeAdmin
      ? "make this user an administrator"
      : "remove administrator access from this user";

    const confirmed = window.confirm(
      `Are you sure you want to ${action}?\n\n${user.name || user.email}`,
    );

    if (!confirmed) {
      return;
    }

    setChangingUid(user.uid);
    setError(null);

    try {
      await setUserAdministrator(
        functions,
        user.uid,
        makeAdmin,
      );

      setUsers((currentUsers) =>
        currentUsers.map((currentUser) =>
          currentUser.uid === user.uid
            ? {
                ...currentUser,
                role: makeAdmin ? "admin" : "student",
              }
            : currentUser,
        ),
      );
    } catch (err) {
      console.error("Unable to change user role.", err);
      setError(
        makeAdmin
          ? "Unable to make the user an administrator."
          : "Unable to remove administrator access.",
      );
    } finally {
      setChangingUid(null);
    }
  }

  const studentCount = users.filter(
    (user) => user.role === "student",
  ).length;

  const adminCount = users.filter(
    (user) => user.role === "admin",
  ).length;

  return (
    <div className="admin-users-page">
      <section className="admin-page-header">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>User Management</h1>
          <p className="admin-page-subtitle">
            Manage registered users and administrator access.
          </p>
        </div>

        <div className="admin-page-badge">
          <Shield size={16} />
          Administrator
        </div>
      </section>

      <section className="admin-user-summary">
        <article className="admin-user-summary-card">
          <div className="admin-user-summary-icon">
            <Users size={20} />
          </div>

          <div>
            <span>Total users</span>
            <strong>{users.length}</strong>
          </div>
        </article>

        <article className="admin-user-summary-card">
          <div className="admin-user-summary-icon">
            <Users size={20} />
          </div>

          <div>
            <span>Students</span>
            <strong>{studentCount}</strong>
          </div>
        </article>

        <article className="admin-user-summary-card">
          <div className="admin-user-summary-icon">
            <Shield size={20} />
          </div>

          <div>
            <span>Administrators</span>
            <strong>{adminCount}</strong>
          </div>
        </article>
      </section>

      <section className="admin-users-section">
        <div className="admin-users-toolbar">
          <div>
            <h2>Registered users</h2>
            <p>
              New accounts are students by default. Only administrators can
              change administrator access.
            </p>
          </div>

          <div className="admin-users-filters">
            <label className="admin-users-search">
              <Search size={17} />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search users..."
                aria-label="Search users"
              />
            </label>

            <select
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(event.target.value as RoleFilter)
              }
              aria-label="Filter users by role"
            >
              <option value="all">All roles</option>
              <option value="student">Students</option>
              <option value="admin">Administrators</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="admin-users-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="admin-users-empty">
            <Users size={28} />
            <h3>Loading users...</h3>
            <p>Fetching registered accounts.</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="admin-users-empty">
            <Users size={28} />
            <h3>No users found</h3>
            <p>
              No registered users match the current search and filter.
            </p>
          </div>
        ) : (
          <div className="admin-users-list">
            {filteredUsers.map((user) => {
              const isCurrentUser = user.uid === currentUserUid;
              const isChanging = changingUid === user.uid;
              const isAdmin = user.role === "admin";

              return (
                <article
                  key={user.uid}
                  className="admin-user-card"
                >
                  <div className="admin-user-avatar">
                    {(
                      user.name ||
                      user.email ||
                      "U"
                    )
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="admin-user-details">
                    <div className="admin-user-name-row">
                      <h3>{user.name || "Unnamed user"}</h3>

                      <span
                        className={`admin-user-role ${
                          isAdmin ? "admin" : "student"
                        }`}
                      >
                        {isAdmin ? "Administrator" : "Student"}
                      </span>
                    </div>

                    <p>{user.email || "No email"}</p>

                    <div className="admin-user-meta">
                      <span>
                        Department:{" "}
                        {user.department || "Not specified"}
                      </span>

                      <span>
                        Joined: {formatDate(user.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="admin-user-actions">
                    {isCurrentUser ? (
                      <span className="admin-user-current">
                        Current account
                      </span>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        className="admin-user-action danger"
                        disabled={isChanging}
                        onClick={() =>
                          void handleRoleChange(user, false)
                        }
                      >
                        <ShieldOff size={16} />

                        {isChanging
                          ? "Updating..."
                          : "Remove administrator"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="admin-user-action"
                        disabled={isChanging}
                        onClick={() =>
                          void handleRoleChange(user, true)
                        }
                      >
                        <Shield size={16} />

                        {isChanging
                          ? "Updating..."
                          : "Make administrator"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
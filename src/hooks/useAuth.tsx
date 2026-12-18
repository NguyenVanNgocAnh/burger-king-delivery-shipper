import React, { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
} from "../services/firebase";
import { UserProfile } from "../types";

interface UpdateShipperProfileInput {
  fullName: string;
  phone: string;
  vehicleType?: string;
  vehiclePlate?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isShipperAuthorized: boolean;
  isAdminAuthorized: boolean;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  updateShipperProfile: (input: UpdateShipperProfileInput) => Promise<void>;
  toggleOnlineStatus: (isOnline: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Reads existing user document without ever elevating role.
  // If no user doc exists (e.g. first Google login), creates a locked-down "customer" profile only.
  const loadOrCreateRestrictedProfile = async (
    user: User
  ): Promise<UserProfile> => {
    if (!db || !auth) {
      throw new Error("Firebase chưa được cấu hình.");
    }
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = { uid: snap.id, ...snap.data() } as UserProfile;
      if (existing.isLocked) {
        await signOut(auth);
        throw new Error("Tài khoản của bạn đã bị quản trị viên khóa.");
      }
      return existing;
    }

    const restrictedProfile: UserProfile = {
      uid: user.uid,
      fullName: user.displayName || "Người dùng mới",
      email: user.email || "",
      phone: "",
      role: "customer",
      isLocked: false,
      createdAt: new Date().toISOString(),
    };

    await setDoc(ref, restrictedProfile);
    return restrictedProfile;
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setFirebaseUser(user);
      const userRef = doc(db!, "users", user.uid);

      unsubProfile = onSnapshot(
        userRef,
        async (snap) => {
          if (snap.exists()) {
            const data = { uid: snap.id, ...snap.data() } as UserProfile;
            if (data.isLocked) {
              toast.error("Tài khoản của bạn đã bị quản trị viên khóa.");
              await signOut(auth!);
              setFirebaseUser(null);
              setProfile(null);
            } else {
              setProfile(data);
            }
            setLoading(false);
          } else {
            try {
              const created = await loadOrCreateRestrictedProfile(user);
              setProfile(created);
            } catch (err) {
              toast.error(
                err instanceof Error
                  ? err.message
                  : "Không thể tải hồ sơ người dùng."
              );
            } finally {
              setLoading(false);
            }
          }
        },
        (err) => {
          console.error("Lỗi đồng bộ hồ sơ:", err);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    if (!auth) throw new Error("Firebase chưa được cấu hình.");
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const prof = await loadOrCreateRestrictedProfile(cred.user);
    setProfile(prof);
    return prof;
  };

  const loginWithGoogle = async () => {
    if (!auth || !googleProvider) {
      throw new Error("Firebase chưa được cấu hình.");
    }
    const cred = await signInWithPopup(auth, googleProvider);
    const prof = await loadOrCreateRestrictedProfile(cred.user);
    setProfile(prof);
    return prof;
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    try {
      sessionStorage.clear();
      if (typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
        const dbs = await indexedDB.databases();
        for (const info of dbs) {
          if (info.name && info.name.startsWith("firestore")) {
            indexedDB.deleteDatabase(info.name);
          }
        }
      }
    } catch {
      // Ignore storage cleanup restrictions in private browsing modes
    }
  };

  const resetPassword = async (email: string) => {
    if (!auth) throw new Error("Firebase chưa được cấu hình.");
    await sendPasswordResetEmail(auth, email.trim());
  };

  const changePassword = async (newPassword: string) => {
    if (!auth?.currentUser) throw new Error("Bạn chưa đăng nhập.");
    await updatePassword(auth.currentUser, newPassword);
  };

  const updateShipperProfile = async (input: UpdateShipperProfileInput) => {
    if (!db || !profile) throw new Error("Bạn chưa đăng nhập.");
    if (profile.role !== "shipper" || profile.isLocked) {
      throw new Error("Không có quyền cập nhật hồ sơ Shipper.");
    }
    // Never write role or isLocked from client profile edits
    const payload = {
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      vehicleType: input.vehicleType?.trim() || "",
      vehiclePlate: input.vehiclePlate?.trim().toUpperCase() || "",
      lastActiveAt: new Date().toISOString(),
    };
    await updateDoc(doc(db, "users", profile.uid), payload);
    setProfile({ ...profile, ...payload });
  };

  const toggleOnlineStatus = async (isOnline: boolean) => {
    if (!db || !profile) throw new Error("Bạn chưa đăng nhập.");
    if (profile.role !== "shipper" || profile.isLocked) {
      throw new Error("Không có quyền thay đổi trạng thái trực.");
    }
    const payload = {
      isOnline,
      lastActiveAt: new Date().toISOString(),
    };
    await updateDoc(doc(db, "users", profile.uid), payload);
    setProfile({ ...profile, ...payload });
  };

  // Strict RBAC: ONLY role === "shipper" and isLocked === false can access Shipper app
  const isShipperAuthorized = Boolean(
    profile && profile.role === "shipper" && profile.isLocked === false
  );

  // Separate strict RBAC for Admin Shipper Provisioning workflow
  const isAdminAuthorized = Boolean(
    profile && profile.role === "admin" && profile.isLocked === false
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        isShipperAuthorized,
        isAdminAuthorized,
        loginWithEmail,
        loginWithGoogle,
        logout,
        resetPassword,
        changePassword,
        updateShipperProfile,
        toggleOnlineStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải dùng bên trong AuthProvider");
  return ctx;
};

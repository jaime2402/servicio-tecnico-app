"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";

export default function LogoutButton() {
  const handleLogout = async () => {
    try {
      await signOut({ redirect: false });
    } finally {
      window.location.assign("/login");
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleLogout}
      className="h-9 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 font-semibold text-xs cursor-pointer"
    >
      <LogOut className="w-3.5 h-3.5 mr-1.5" />
      Cerrar sesión
    </Button>
  );
}

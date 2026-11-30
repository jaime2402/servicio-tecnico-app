"use client";

import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Transición fluida de entrada entre apartados del panel.
 * Usa framer-motion sin bloquear el desmontaje (cero latencia percibida) y
 * respeta automáticamente `prefers-reduced-motion` y `html[data-motion="reduced"]`.
 */
export default function RouteTransition({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}

import { Workspace } from "@/components/workspace";

/** Laporan dan slide memakai draf yang sama, jadi drafnya dipegang di atas kedua halaman. */
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <Workspace>{children}</Workspace>;
}

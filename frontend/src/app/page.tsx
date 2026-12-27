import { DocumentList } from "@/components/DocumentList";
import { loadLibrary } from "@/lib/templates";

export default function Home() {
  return <DocumentList library={loadLibrary()} />;
}

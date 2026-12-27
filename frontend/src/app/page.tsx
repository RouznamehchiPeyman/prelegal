import { DocumentCreator } from "@/components/DocumentCreator";
import { loadLibrary } from "@/lib/templates";

export default function Home() {
  return <DocumentCreator library={loadLibrary()} />;
}

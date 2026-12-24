import { NdaCreator } from "@/components/NdaCreator";
import { loadNdaTemplates } from "@/lib/templates";

export default function Home() {
  return <NdaCreator templates={loadNdaTemplates()} />;
}

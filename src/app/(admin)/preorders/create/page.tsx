import type { Metadata } from "next";
import { PreorderForm } from "@/components/PreorderForm";

export const metadata: Metadata = {
  title: "Create preorder",
  description: "Set up a new preorder campaign window.",
};

export default function CreatePreorderPage() {
  return <PreorderForm />;
}

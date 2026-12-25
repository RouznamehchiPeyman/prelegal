import { EMPTY_FORM, type NdaForm } from "./form";

/** A valid form for tests, with the optional fields left blank. */
export const COMPLETE_FORM: NdaForm = {
  ...EMPTY_FORM,
  effectiveDate: "2026-12-24",
  governingLaw: "Delaware",
  jurisdiction: "New Castle, Delaware",
  party1Name: "Ada Park",
  party1Company: "Northwind Robotics, Inc.",
  party1Address: "legal@northwind.example",
  party2Name: "Sam Osei",
  party2Company: "Harbor & Pine LLC",
  party2Address: "12 Quay Street\nPortland, ME 04101",
};

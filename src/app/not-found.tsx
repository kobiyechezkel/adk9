import { ButtonLink } from "@/components/ui/button-link";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h1 className="text-3xl font-bold">העמוד לא נמצא</h1>
      <p className="text-lg text-muted">ייתכן שהקישור שגוי או שהעמוד הוסר.</p>
      <ButtonLink href="/">לדף הבית</ButtonLink>
    </main>
  );
}

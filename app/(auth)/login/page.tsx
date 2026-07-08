import type { Metadata } from "next";
import { LoginForm } from "@/components/forms/LoginForm";

export const metadata: Metadata = {
  title: "Accedi",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col justify-center bg-gray-50 px-4 py-8">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-brand-700">EUROSARDA</h1>
          <p className="mt-1 text-sm text-gray-600">
            Rapportini giornalieri autisti
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}

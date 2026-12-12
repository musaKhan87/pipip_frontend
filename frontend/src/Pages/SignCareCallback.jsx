import { CheckCircle2 } from "lucide-react";
import { Button } from "../components/ui/button";

export default function SignCareCallback({ type = "digilocker" }) {
  const isEsign = type === "esign";

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-xl p-7 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="font-display text-xl font-black text-slate-900">
          {isEsign ? "Agreement Signing Submitted" : "DigiLocker Flow Completed"}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {isEsign
            ? "Thank you for signing your Pipip Rental Agreement. You can close this window and return to the hub counter."
            : "Your DigiLocker verification step is complete. You can close this window and return to the Pipip booking screen."}
        </p>
        <Button
          onClick={() => window.close()}
          className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
        >
          Close Window
        </Button>
      </div>
    </div>
  );
}

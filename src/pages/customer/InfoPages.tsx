import { Factory, Instagram, Mail, MapPin, Phone, ShieldCheck, Store, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Plant, Shop } from '../../types';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <div className="flex items-center gap-4">
        <img src="/logo.jpg" alt="Suddhanta" className="h-16 w-16 rounded-xl border border-[#E5E7EB] bg-white object-cover" />
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#14532D]">About Suddhanta Milk &amp; Foods</h1>
          <p className="text-sm font-medium text-[#166534]">सुधांता - जहां शुद्धता है पहचान</p>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-[#64748B]">
        Founded by <strong>Ratnesh Gurjar</strong>, Suddhanta Milk &amp; Foods was built with a clear mission: deliver pure, unadulterated, lab-tested milk and traditional dairy products from local farmers directly to families every morning. Our dairy processing plant at Garoth (Mandsaur, M.P.) and retail outlets uphold strict cold-chain hygiene and transparent quality testing.
      </p>
      <div className="card flex items-start gap-4 bg-[#F0FDF4] p-6">
        <ShieldCheck className="h-8 w-8 shrink-0 text-[#166534]" />
        <div>
          <h3 className="font-bold text-[#14532D]">Farm-to-Home Traceability</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#1F2937]">
            Every milk collection batch is tested for Fat, SNF, temperature, and lactometer purity before pasteurization and chilled dispatch to our retail outlets.
          </p>
        </div>
      </div>
    </div>
  );
}

export function OurPlantsPage() {
  const [plants, setPlants] = useState<Plant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/catalog/plants')
      .then((res) => setPlants(res.data.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#14532D]">Our Dairy Processing Plants</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Direct farmer procurement, lab-tested chilling, and hygienic dairy processing.
        </p>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {plants.map((p) => (
            <div key={p._id} className="card space-y-3 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#166534]">
                  <Factory className="h-6 w-6" />
                </div>
                <div>
                  <span className="font-mono text-xs font-bold text-[#166534]">{p.code}</span>
                  <h2 className="text-base font-bold text-[#1F2937]">{p.name}</h2>
                </div>
              </div>
              <p className="flex items-start gap-2 text-xs text-[#64748B]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                <span>{p.address}, {p.city}, {p.state} - {p.pincode}</span>
              </p>
              <p className="flex items-center gap-2 text-xs text-[#64748B]">
                <Phone className="h-4 w-4 shrink-0 text-[#166534]" />
                <span>{p.phone}</span>
              </p>
              <div className="rounded-lg bg-[#FFFDF5] px-3 py-2 text-xs font-medium text-[#14532D]">
                Processing Capacity: {p.capacityLitresPerDay.toLocaleString('en-IN')} Litres / Day
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OurShopsPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/catalog/shops')
      .then((res) => setShops(res.data.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#14532D]">Our Retail Shops</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Visit our retail outlets for counter shopping or OTP-verified online order pickup.
        </p>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <div className="grid gap-5 sm:grid-cols-3">
          {shops.map((s) => (
            <div key={s._id} className="card space-y-2.5 p-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#166534]">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <span className="font-mono text-[11px] font-bold text-[#166534]">{s.code}</span>
                  <h2 className="text-sm font-bold text-[#1F2937]">{s.name}</h2>
                </div>
              </div>
              <p className="flex items-start gap-2 text-xs text-[#64748B]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />
                <span>{s.address}, {s.city} - {s.pincode}</span>
              </p>
              <p className="flex items-center gap-2 text-xs text-[#64748B]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                <span>{s.phone}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#14532D]">Contact Suddhanta Milk &amp; Foods</h1>
        <p className="mt-1 text-sm text-[#64748B]">सुधांता - जहां शुद्धता है पहचान</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <User className="h-6 w-6 text-[#166534]" />
          <h3 className="mt-3 font-bold">Founder &amp; CEO</h3>
          <p className="mt-1 text-xs font-semibold text-[#1F2937]">Ratnesh Gurjar</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Suddhanta Milk &amp; Foods</p>
        </div>
        <div className="card p-5">
          <Phone className="h-6 w-6 text-[#166534]" />
          <h3 className="mt-3 font-bold">Phone Numbers</h3>
          <p className="mt-1 text-xs text-[#64748B]">+91 7693945313</p>
          <p className="text-xs text-[#64748B]">+91 8435324237</p>
        </div>
        <div className="card p-5">
          <Mail className="h-6 w-6 text-[#166534]" />
          <h3 className="mt-3 font-bold">Email &amp; Social</h3>
          <p className="mt-1 text-xs text-[#64748B]">suddhanta9@gmail.com</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#166534]">
            <Instagram className="h-3.5 w-3.5" /> @suddhanta_milk_foods
          </p>
        </div>
        <div className="card p-5">
          <MapPin className="h-6 w-6 text-[#166534]" />
          <h3 className="mt-3 font-bold">Dairy Plant Location</h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Sathkehda Road, Barkheda Ganagsa, Tehsil Garoth, Dist - Mandsaur, M.P. - 458880
          </p>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="font-serif text-2xl font-bold text-[#14532D]">Privacy Policy</h1>
      <p className="text-sm leading-relaxed text-[#64748B]">
        Suddhanta Milk &amp; Foods respects your privacy. Customer contact details, delivery addresses, and order records are used solely for order fulfillment, invoice generation, and delivery coordination. Payment proofs (UTR numbers) are securely verified by authorized staff and never shared with third parties.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="font-serif text-2xl font-bold text-[#14532D]">Terms &amp; Conditions</h1>
      <p className="text-sm leading-relaxed text-[#64748B]">
        Fresh dairy items are perishable and dispatched under chilled conditions. Shop pickup orders require presenting the 6-digit OTP at the assigned outlet. UPI payments are processed upon manual verification of the submitted transaction reference (UTR).
      </p>
    </div>
  );
}

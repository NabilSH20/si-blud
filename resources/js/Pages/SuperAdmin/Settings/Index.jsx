import { Head, useForm, usePage } from "@inertiajs/react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Save,
  UserCheck,
} from "lucide-react";
import { Button } from "@/Components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/Components/ui/Card";
import { PageHeader } from "@/Components/ui/PageHeader";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";

export default function Index({ settings = [], success }) {
  const { flash } = usePage().props;
  const initialValues = {};
  for (const s of settings) {
    initialValues[s.key_name] = s.value || "";
  }

  const { data, setData, post, processing, errors } = useForm({
    settings: initialValues,
  });

  const firstErrorMessage =
    flash?.error ||
    errors?.settings ||
    Object.values(errors || {}).find((val) => Boolean(val));

  const handleFieldChange = (key, val) => {
    setData("settings", {
      ...data.settings,
      [key]: val,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    post(route("superadmin.settings.update"));
  };

  const inputClass =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600";

  return (
    <SuperAdminLayout>
      <Head title="Pengaturan Dokumen Cetak - Super Admin SI-BLUD" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <div className="flex items-center gap-3">
              <ProcessIndicator
                active={processing}
                phases={["Menyimpan pengaturan"]}
              />
              <Button disabled={processing} form="settings-form" type="submit">
                <Save
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                <span>Simpan Pengaturan</span>
              </Button>
            </div>
          }
          description="Atur identitas kop surat rumah sakit serta nama dan NIP pejabat penandatangan dokumen resmi."
          title="Pengaturan Dokumen Cetak"
        />

        {success && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-600"
              strokeWidth={1.75}
            />
            <span>{success}</span>
          </div>
        )}
        {firstErrorMessage && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            <AlertCircle
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <span>{firstErrorMessage}</span>
          </div>
        )}

        <form className="space-y-5" id="settings-form" onSubmit={handleSubmit}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Building2
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <CardTitle>Identitas Rumah Sakit & Kop Surat</CardTitle>
                  <CardDescription>
                    Dicetak pada header seluruh laporan RBA, LRA, dan Nota
                    Dinas.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="setting-hospital-name"
                >
                  Nama Instansi / Rumah Sakit
                </label>
                <input
                  className={inputClass}
                  id="setting-hospital-name"
                  onChange={(e) =>
                    handleFieldChange("hospital_name", e.target.value)
                  }
                  placeholder="Rumah Sakit Jiwa Tampan Provinsi Riau"
                  type="text"
                  value={data.settings.hospital_name || ""}
                />
              </div>
              <div className="md:col-span-2">
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="setting-hospital-address"
                >
                  Alamat Lengkap Instansi
                </label>
                <textarea
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="setting-hospital-address"
                  onChange={(e) =>
                    handleFieldChange("hospital_address", e.target.value)
                  }
                  placeholder="Jl. H.R. Soebrantas Km. 12.5, Panam, Pekanbaru, Riau"
                  rows={2}
                  value={data.settings.hospital_address || ""}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="setting-hospital-phone"
                >
                  Nomor Telepon / Fax
                </label>
                <input
                  className={inputClass}
                  id="setting-hospital-phone"
                  onChange={(e) =>
                    handleFieldChange("hospital_phone", e.target.value)
                  }
                  type="text"
                  value={data.settings.hospital_phone || ""}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="setting-hospital-email"
                >
                  Email Resmi
                </label>
                <input
                  className={inputClass}
                  id="setting-hospital-email"
                  onChange={(e) =>
                    handleFieldChange("hospital_email", e.target.value)
                  }
                  type="email"
                  value={data.settings.hospital_email || ""}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="setting-hospital-website"
                >
                  Website Resmi
                </label>
                <input
                  className={inputClass}
                  id="setting-hospital-website"
                  onChange={(e) =>
                    handleFieldChange("hospital_website", e.target.value)
                  }
                  type="text"
                  value={data.settings.hospital_website || ""}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="setting-city"
                >
                  Kota Penetapan Dokumen
                </label>
                <input
                  className={inputClass}
                  id="setting-city"
                  onChange={(e) =>
                    handleFieldChange("city_name", e.target.value)
                  }
                  placeholder="Pekanbaru"
                  type="text"
                  value={data.settings.city_name || ""}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <UserCheck
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <CardTitle>Pejabat Penandatangan Resmi</CardTitle>
                  <CardDescription>
                    Tercetak pada blok tanda tangan RBA, LRA, Surplus/Defisit,
                    dan Nota Dinas.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  title: "Direktur Rumah Sakit Jiwa Tampan",
                  nameKey: "director_name",
                  nipKey: "director_nip",
                  titleKey: "director_title",
                  nipLabel: "NIP Direktur",
                },
                {
                  title: "Pejabat Verifikator Perencanaan",
                  nameKey: "planning_head_name",
                  nipKey: "planning_head_nip",
                  titleKey: "planning_head_title",
                  nipLabel: "NIP Pejabat",
                },
                {
                  title: "Bendahara Pengeluaran BLUD",
                  nameKey: "treasurer_name",
                  nipKey: "treasurer_nip",
                  titleKey: "treasurer_title",
                  nipLabel: "NIP Bendahara",
                },
              ].map((signer) => (
                <div
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                  key={signer.nameKey}
                >
                  <h3 className="mb-3 text-xs font-semibold text-slate-900">
                    {signer.title}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        className="mb-1 block text-xs font-medium text-slate-600"
                        htmlFor={signer.nameKey}
                      >
                        Nama Lengkap & Gelar
                      </label>
                      <input
                        className={inputClass}
                        id={signer.nameKey}
                        onChange={(e) =>
                          handleFieldChange(signer.nameKey, e.target.value)
                        }
                        type="text"
                        value={data.settings[signer.nameKey] || ""}
                      />
                    </div>
                    <div>
                      <label
                        className="mb-1 block text-xs font-medium text-slate-600"
                        htmlFor={signer.nipKey}
                      >
                        {signer.nipLabel}
                      </label>
                      <input
                        className={`${inputClass} font-mono text-xs`}
                        id={signer.nipKey}
                        onChange={(e) =>
                          handleFieldChange(signer.nipKey, e.target.value)
                        }
                        type="text"
                        value={data.settings[signer.nipKey] || ""}
                      />
                    </div>
                    <div>
                      <label
                        className="mb-1 block text-xs font-medium text-slate-600"
                        htmlFor={signer.titleKey}
                      >
                        Jabatan Resmi
                      </label>
                      <input
                        className={inputClass}
                        id={signer.titleKey}
                        onChange={(e) =>
                          handleFieldChange(signer.titleKey, e.target.value)
                        }
                        type="text"
                        value={data.settings[signer.titleKey] || ""}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button disabled={processing} type="submit">
              <Save aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              <span>
                {processing ? "Menyimpan..." : "Simpan Perubahan Pengaturan"}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </SuperAdminLayout>
  );
}

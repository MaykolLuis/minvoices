"use client"

import * as React from "react"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Save,
  Loader2,
  FileText,
  Eye,
  RotateCcw,
  Globe,
  Image as ImageIcon,
  User,
  Building2,
  QrCode,
  PenLine,
  Trash2,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { PaymentMethodSelector } from "@/components/ui/payment-method-selector"
import { toast } from "sonner"
import { SUPPORTED_LANGUAGES } from "@/lib/invoice-labels"

interface PaymentMethodOption {
  id: string
  name: string
  description: string | null
}

interface InvoiceSettings {
  number_prefix: string
  number_format: string
  number_padding: number
  include_year: boolean
  year_format: string
  separator: string
  next_number: number
  thanks_message: string
  footer_text: string
  default_payment_method_id: string
  default_due_days: number
  invoice_language: string
  show_business_logo: boolean
  billed_by_source: string
  show_qr_code: boolean
  signature_path: string
}

const defaultSettings: InvoiceSettings = {
  number_prefix: "INV",
  number_format: "prefix-number",
  number_padding: 4,
  include_year: false,
  year_format: "full",
  separator: "-",
  next_number: 1,
  thanks_message: "",
  footer_text: "",
  default_payment_method_id: "",
  default_due_days: 7,
  invoice_language: "en",
  show_business_logo: true,
  billed_by_source: "business",
  show_qr_code: true,
  signature_path: "",
}

function generatePreview(s: InvoiceSettings): string {
  const num = s.next_number
  const padded = num.toString().padStart(s.number_padding, "0")
  const sep = s.separator || "-"
  const year = new Date().getFullYear()
  const shortYear = year.toString().slice(-2)

  let yearPart = ""
  if (s.include_year) {
    yearPart = s.year_format === "short" ? shortYear : year.toString()
  }

  switch (s.number_format) {
    case "prefix-year-number":
      return `${s.number_prefix}${sep}${yearPart}${sep}${padded}`
    case "prefix-number-year":
      return `${s.number_prefix}${sep}${padded}${sep}${yearPart}`
    case "number-year":
      return `${padded}${sep}${yearPart}`
    case "prefix-number":
    default:
      if (s.include_year) {
        return `${s.number_prefix}${sep}${yearPart}${sep}${padded}`
      }
      return `${s.number_prefix}${sep}${padded}`
  }
}

export function InvoiceSettingsForm() {
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [settings, setSettings] = React.useState<InvoiceSettings>(defaultSettings)
  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethodOption[]>([])


  // Fetch settings and payment methods
  React.useEffect(() => {
    Promise.all([
      fetch("/api/invoice-settings").then(r => r.json()).catch(() => ({ settings: null })),
      fetch("/api/payment-methods").then(r => r.json()).catch(() => []),
    ]).then(([settingsData, pmData]) => {
      if (settingsData?.settings) {
        const s = settingsData.settings
        setSettings({
          number_prefix: s.number_prefix || "INV",
          number_format: s.number_format || "prefix-number",
          number_padding: s.number_padding || 4,
          include_year: !!s.include_year,
          year_format: s.year_format || "full",
          separator: s.separator || "-",
          next_number: s.next_number || 1,
          thanks_message: s.thanks_message || "",
          footer_text: s.footer_text || "",
          default_payment_method_id: s.default_payment_method_id || "",
          default_due_days: s.default_due_days || 7,
          invoice_language: s.invoice_language || "en",
          show_business_logo: !!s.show_business_logo,
          billed_by_source: s.billed_by_source || "business",
          show_qr_code: s.show_qr_code !== undefined ? !!s.show_qr_code : true,
          signature_path: s.signature_path || "",
        })
      }

      const pmList = Array.isArray(pmData) ? pmData : (pmData.paymentMethods || [])
      setPaymentMethods(pmList)
      setIsLoading(false)
    })
  }, [])

  const preview = React.useMemo(() => generatePreview(settings), [settings])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch("/api/invoice-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          number_prefix: settings.number_prefix,
          number_format: settings.number_format,
          number_padding: settings.number_padding,
          include_year: settings.include_year,
          year_format: settings.year_format,
          separator: settings.separator,
          next_number: settings.next_number,
          thanks_message: settings.thanks_message || null,
          footer_text: settings.footer_text || null,
          default_payment_method_id: settings.default_payment_method_id || null,
          default_due_days: settings.default_due_days,
          invoice_language: settings.invoice_language,
          show_business_logo: settings.show_business_logo,
          billed_by_source: settings.billed_by_source,
          show_qr_code: settings.show_qr_code,
          signature_path: settings.signature_path || null,
        }),
      })

      if (response.ok) {
        toast.success("Saved", { description: "Invoice settings saved successfully." })
      } else {
        const err = await response.json()
        toast.error("Error", { description: err.error || "Failed to save settings" })
      }
    } catch {
      toast.error("Error", { description: "Failed to save settings. Please try again." })
    } finally {
      setIsSaving(false)
    }
  }

  const handleReset = () => {
    setSettings(defaultSettings)
  }

  const update = (field: keyof InvoiceSettings, value: any) => {
    setSettings(prev => ({ ...prev, [field]: value }))
  }

  const [isUploadingSignature, setIsUploadingSignature] = React.useState(false)
  const signatureInputRef = React.useRef<HTMLInputElement>(null)

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploadingSignature(true)
    try {
      const formData = new FormData()
      formData.append("signature", file)
      const res = await fetch("/api/invoice-settings/signature", {
        method: "POST",
        body: formData,
      })
      if (res.ok) {
        const data = await res.json()
        setSettings(prev => ({ ...prev, signature_path: data.signature_path }))
        toast.success("Uploaded", { description: "Signature uploaded successfully." })
      } else {
        const err = await res.json()
        toast.error("Error", { description: err.error || "Failed to upload signature" })
      }
    } catch {
      toast.error("Error", { description: "Failed to upload signature." })
    } finally {
      setIsUploadingSignature(false)
      if (signatureInputRef.current) signatureInputRef.current.value = ""
    }
  }

  const handleSignatureDelete = async () => {
    try {
      const res = await fetch("/api/invoice-settings/signature", { method: "DELETE" })
      if (res.ok) {
        setSettings(prev => ({ ...prev, signature_path: "" }))
        toast.success("Removed", { description: "Signature removed successfully." })
      }
    } catch {
      toast.error("Error", { description: "Failed to remove signature." })
    }
  }

  if (isLoading) {
    return (
      <PageLoader message="Loading settings..." />
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Invoice Settings</h2>
            <p className="text-sm text-muted-foreground">Configure invoice numbering, default messages, and preferences.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="size-3.5 mr-1.5" />
            Reset to Defaults
          </Button>
          <Button size="sm" onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : <Save className="size-3.5 mr-1.5" />}
            Save Settings
          </Button>
        </div>
      </div>

      <Separator />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* LEFT: Settings */}
        <div className="space-y-6">
          {/* Invoice Number Format */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="size-4" />
                Invoice Number Format
              </CardTitle>
              <CardDescription>Configure how invoice numbers are generated.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Preview */}
              <div className="rounded-lg border bg-muted/50 p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Next invoice number preview:</p>
                <p className="text-2xl font-bold tracking-wider">{preview}</p>
              </div>

              {/* Prefix */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="prefix">Prefix</Label>
                  <Input
                    id="prefix"
                    value={settings.number_prefix}
                    onChange={e => update("number_prefix", e.target.value)}
                    placeholder="INV"
                  />
                  <p className="text-xs text-muted-foreground">e.g. INV, FAKT, FA</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="separator">Separator</Label>
                  <Select value={settings.separator === "" ? "none" : settings.separator} onValueChange={v => update("separator", v === "none" ? "" : v)}>
                    <SelectTrigger id="separator">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="-">Dash ( - )</SelectItem>
                      <SelectItem value="/">Slash ( / )</SelectItem>
                      <SelectItem value=".">Dot ( . )</SelectItem>
                      <SelectItem value=" ">Space</SelectItem>
                      <SelectItem value="none">None</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Format */}
              <div className="space-y-2">
                <Label>Number Format</Label>
                <Select value={settings.number_format} onValueChange={v => update("number_format", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="prefix-number">Prefix + Number (INV-0001)</SelectItem>
                    <SelectItem value="prefix-year-number">Prefix + Year + Number (INV-2026-0001)</SelectItem>
                    <SelectItem value="prefix-number-year">Prefix + Number + Year (INV-0001-2026)</SelectItem>
                    <SelectItem value="number-year">Number + Year (0001-2026)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Number Padding & Next Number */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="padding">Number Padding</Label>
                  <Select value={settings.number_padding.toString()} onValueChange={v => update("number_padding", parseInt(v))}>
                    <SelectTrigger id="padding">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 digit (1)</SelectItem>
                      <SelectItem value="2">2 digits (01)</SelectItem>
                      <SelectItem value="3">3 digits (001)</SelectItem>
                      <SelectItem value="4">4 digits (0001)</SelectItem>
                      <SelectItem value="5">5 digits (00001)</SelectItem>
                      <SelectItem value="6">6 digits (000001)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nextNumber">Next Number</Label>
                  <Input
                    id="nextNumber"
                    type="number"
                    min={1}
                    value={settings.next_number}
                    onChange={e => update("next_number", parseInt(e.target.value) || 1)}
                  />
                </div>
              </div>

              {/* Include Year */}
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="includeYear" className="cursor-pointer">Include Year</Label>
                  <p className="text-xs text-muted-foreground">Add the year to the invoice number</p>
                </div>
                <Switch
                  id="includeYear"
                  checked={settings.include_year}
                  onCheckedChange={(v: boolean) => update("include_year", v)}
                />
              </div>

              {settings.include_year && (
                <div className="space-y-2">
                  <Label>Year Format</Label>
                  <Select value={settings.year_format} onValueChange={v => update("year_format", v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full">Full year (2026)</SelectItem>
                      <SelectItem value="short">Short year (26)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Default Preferences */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Default Preferences</CardTitle>
              <CardDescription>Set defaults for new invoices.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <PaymentMethodSelector
                paymentMethods={paymentMethods}
                value={settings.default_payment_method_id}
                onValueChange={v => update("default_payment_method_id", v)}
                label="Default Payment Method"
              />

              <div className="space-y-2">
                <Label htmlFor="dueDays">Default Due Days</Label>
                <Input
                  id="dueDays"
                  type="number"
                  min={0}
                  value={settings.default_due_days}
                  onChange={e => update("default_due_days", parseInt(e.target.value) || 0)}
                />
                <p className="text-xs text-muted-foreground">Number of days after issue date for the due date</p>
              </div>
            </CardContent>
          </Card>

          {/* Invoice Display Options */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="size-4" />
                Invoice Display Options
              </CardTitle>
              <CardDescription>Language, logo, and billing identity settings.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Invoice Language */}
              <div className="space-y-2">
                <Label>Invoice Language</Label>
                <Select value={settings.invoice_language} onValueChange={(v: string) => update("invoice_language", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map(lang => (
                      <SelectItem key={lang.code} value={lang.code}>{lang.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Labels on the invoice will be displayed in this language</p>
              </div>

              {/* Show Business Logo */}
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="flex items-center gap-3">
                  <ImageIcon className="size-4 text-muted-foreground" />
                  <div>
                    <Label htmlFor="showLogo" className="cursor-pointer">Show Business Logo</Label>
                    <p className="text-xs text-muted-foreground">Display the business logo on invoices</p>
                  </div>
                </div>
                <Switch
                  id="showLogo"
                  checked={settings.show_business_logo}
                  onCheckedChange={(v: boolean) => update("show_business_logo", v)}
                />
              </div>

              {/* Show QR Code */}
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="flex items-center gap-3">
                  <QrCode className="size-4 text-muted-foreground" />
                  <div>
                    <Label htmlFor="showQr" className="cursor-pointer">Show QR Code</Label>
                    <p className="text-xs text-muted-foreground">Display a QR code of the business website on invoices</p>
                  </div>
                </div>
                <Switch
                  id="showQr"
                  checked={settings.show_qr_code}
                  onCheckedChange={(v: boolean) => update("show_qr_code", v)}
                />
              </div>

              {/* Billed By Source */}
              <div className="space-y-2">
                <Label>Billed By Information</Label>
                <Select value={settings.billed_by_source} onValueChange={(v: string) => update("billed_by_source", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="business">
                      <div className="flex items-center gap-2">
                        <Building2 className="size-3.5" />
                        <span>Business credentials</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="owner">
                      <div className="flex items-center gap-2">
                        <User className="size-3.5" />
                        <span>Owner credentials</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Choose whose details appear in the &quot;Billed by&quot; section</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT: Messages & Preview */}
        <div className="space-y-6">
          {/* Thanks Message */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Thanks Message</CardTitle>
              <CardDescription>Displayed at the bottom of every invoice.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={settings.thanks_message}
                onChange={e => update("thanks_message", e.target.value)}
                placeholder="e.g. DĚKUJEME, ŽE VYUŽÍVÁTE NAŠE SLUŽBY!"
                rows={2}
              />
            </CardContent>
          </Card>

          {/* Footer Text */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Footer Text</CardTitle>
              <CardDescription>Legal text, terms, or additional info shown at the bottom of invoices.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={settings.footer_text}
                onChange={e => update("footer_text", e.target.value)}
                placeholder="e.g. Terms and conditions, registration info, warranty details..."
                rows={5}
              />
            </CardContent>
          </Card>

          {/* Electronic Signature */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <PenLine className="size-4" />
                Electronic Signature
              </CardTitle>
              <CardDescription>Upload a signature image to display on all invoices for a professional look.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {settings.signature_path ? (
                <div className="space-y-3">
                  <div className="rounded-lg border bg-white p-4 flex items-center justify-center">
                    <img
                      src={settings.signature_path}
                      alt="Electronic signature"
                      className="max-h-20 object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => signatureInputRef.current?.click()}
                      disabled={isUploadingSignature}
                    >
                      {isUploadingSignature ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Upload className="mr-2 size-4" />}
                      Replace
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={handleSignatureDelete}
                    >
                      <Trash2 className="mr-2 size-4" />
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-lg border-2 border-dashed p-6 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors"
                  onClick={() => signatureInputRef.current?.click()}
                >
                  <PenLine className="size-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium">Upload signature</p>
                  <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WebP or SVG. Max 512KB.</p>
                  {isUploadingSignature && <Loader2 className="size-4 animate-spin mx-auto mt-2" />}
                </div>
              )}
              <input
                ref={signatureInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                className="hidden"
                onChange={handleSignatureUpload}
              />
            </CardContent>
          </Card>

          {/* Live Preview */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Eye className="size-4" />
                Invoice Footer Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border bg-white p-6 space-y-4">
                {/* Totals placeholder */}
                <div className="space-y-2 ml-auto max-w-[200px]">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>$100.00</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-bold">
                    <span>TOTAL</span>
                    <span>$100.00</span>
                  </div>
                </div>

                {settings.footer_text && (
                  <>
                    <Separator />
                    <p className="text-xs text-muted-foreground whitespace-pre-line">{settings.footer_text}</p>
                  </>
                )}

                {(settings.thanks_message || settings.signature_path) && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1">
                        {settings.thanks_message && (
                          <p className="text-sm font-semibold uppercase tracking-wide">{settings.thanks_message}</p>
                        )}
                      </div>
                      {settings.signature_path && (
                        <img src={settings.signature_path} alt="Signature" className="max-h-16 object-contain shrink-0" />
                      )}
                    </div>
                  </>
                )}

                {!settings.thanks_message && !settings.footer_text && !settings.signature_path && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Add a thanks message, footer text, or signature to see a preview here.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

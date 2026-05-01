import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import { AlertTriangle, Camera, Copy, Loader2, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  demoSerials,
  getProductDetailsPath,
  resolveProductFromQrInput,
} from "@/lib/inventory";

type CameraDevice = { id: string; label: string };

const Scan = () => {
  const navigate = useNavigate();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [scanning, setScanning] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [demoProduct, setDemoProduct] = useState<{ id: string; qr_code_value: string } | null>(
    null,
  );

  const loadDemoProduct = async () => {
    const { data } = await supabase
      .from("products")
      .select("id, qr_code_value, imei_or_serial")
      .in("imei_or_serial", demoSerials)
      .order("created_at", { ascending: true })
      .limit(1);

    setDemoProduct(data?.[0] ?? null);
  };

  const stop = async () => {
    try {
      await scannerRef.current?.stop();
      await scannerRef.current?.clear();
    } catch {
      // Ignore cleanup errors when the camera is already stopped.
    }

    scannerRef.current = null;
    setScanning(false);
  };

  useEffect(() => {
    void loadDemoProduct();
    // Pre-fetch camera list so selector is ready before user clicks start
    Html5Qrcode.getCameras()
      .then((list) => {
        setCameras(list);
        if (list.length > 0 && !selectedCameraId) {
          // Prefer back camera on mobile; fall back to first device
          const back = list.find(
            (c) =>
              c.label.toLowerCase().includes("back") ||
              c.label.toLowerCase().includes("rear") ||
              c.label.toLowerCase().includes("environment"),
          );
          setSelectedCameraId((back ?? list[0]).id);
        }
      })
      .catch(() => {
        /* camera list unavailable until permission granted */
      });

    return () => {
      void stop();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolveAndOpen = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;

    setWorking(true);
    setError(null);

    const product = await resolveProductFromQrInput(trimmed);
    setWorking(false);

    if (!product) {
      const message = "No QeraMobiShop product found for this QR code.";
      setError(message);
      toast.error(message);
      return;
    }

    navigate(getProductDetailsPath(product.id));
  };

  const start = async () => {
    setError(null);

    try {
      const instance = new Html5Qrcode("qr-reader");
      scannerRef.current = instance;

      const config = { fps: 10, qrbox: { width: 260, height: 260 } };
      const onSuccess = async (decodedText: string) => {
        await stop();
        await resolveAndOpen(decodedText);
      };
      const onError = () => {};

      // Use selected camera ID when available, otherwise try environment then any
      if (selectedCameraId) {
        await instance.start(selectedCameraId, config, onSuccess, onError);
      } else {
        try {
          await instance.start({ facingMode: "environment" }, config, onSuccess, onError);
        } catch {
          // Laptop or no environment camera — try first available
          const list = await Html5Qrcode.getCameras().catch(() => [] as CameraDevice[]);
          if (list.length === 0) {
            throw new Error("No camera found on this device.");
          }
          setCameras(list);
          const camId = list[0].id;
          setSelectedCameraId(camId);
          await instance.start(camId, config, onSuccess, onError);
        }
      }

      setScanning(true);
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : String(err ?? "");
      const denied =
        rawMessage.toLowerCase().includes("permission") ||
        rawMessage.toLowerCase().includes("notallowed");
      const noCamera =
        rawMessage.toLowerCase().includes("no camera") ||
        rawMessage.toLowerCase().includes("notfound") ||
        rawMessage.toLowerCase().includes("devicenotfound");
      setError(
        denied
          ? "Camera permission denied. Allow camera access in your browser settings, or use manual input below."
          : noCamera
            ? "No camera found on this device. Use manual input below."
            : rawMessage || "Could not access camera. Use manual input below.",
      );
      scannerRef.current = null;
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Scan Product QR</h1>
        <p className="text-muted-foreground">
          Scan a QeraMobiShop product QR code or paste a QR value manually.
        </p>
      </div>

      <Card className="space-y-4 p-5">
        <div
          id="qr-reader"
          className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-slate-950 text-white"
        >
          {!scanning && (
            <div className="text-center">
              <ScanLine className="mx-auto mb-2 h-12 w-12 opacity-70" />
              <p className="text-sm opacity-80">Camera scanner is ready to start.</p>
            </div>
          )}
        </div>

        {cameras.length > 1 && !scanning && (
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Select value={selectedCameraId} onValueChange={setSelectedCameraId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select camera" />
              </SelectTrigger>
              <SelectContent>
                {cameras.map((cam) => (
                  <SelectItem key={cam.id} value={cam.id}>
                    {cam.label || cam.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          Use the camera to scan printed QR labels. Manual input below also accepts a UUID,
          <code className="mx-1 rounded bg-muted-foreground/10 px-1">product-...</code>
          value, or full product URL.
        </div>

        {error && (
          <div className="flex gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          {!scanning ? (
            <Button onClick={start} className="h-11 flex-1">
              <ScanLine className="mr-2 h-4 w-4" />
              Start Scanner
            </Button>
          ) : (
            <Button onClick={() => void stop()} variant="outline" className="h-11 flex-1">
              Stop Scanner
            </Button>
          )}
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Manual QR Input</h2>
          <p className="text-sm text-muted-foreground">
            Paste a full URL, QR value, or product UUID to open the matching product.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void resolveAndOpen(manual);
            }}
            placeholder="Paste product URL, UUID, or product-... value"
          />
          <Button
            onClick={() => void resolveAndOpen(manual)}
            disabled={!manual.trim() || working}
          >
            {working && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Open Product
          </Button>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">QR Testing Tools</h2>
          <p className="text-sm text-muted-foreground">
            Use demo products to verify your scanner and QR labels work correctly.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              if (!demoProduct) return;
              navigate(getProductDetailsPath(demoProduct.id));
            }}
            disabled={!demoProduct}
          >
            Open First Demo Product
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              if (!demoProduct) return;
              setManual(demoProduct.qr_code_value);
              void resolveAndOpen(demoProduct.qr_code_value);
            }}
            disabled={!demoProduct}
          >
            Use First Demo Product
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              if (!demoProduct) return;
              void navigator.clipboard.writeText(demoProduct.qr_code_value);
              toast.success("QR value copied to clipboard.");
            }}
            disabled={!demoProduct}
          >
            <Copy className="mr-2 h-4 w-4" />
            Copy First Demo QR Value
          </Button>
        </div>

        {!demoProduct && (
          <p className="text-xs text-muted-foreground">
            No demo products found. Add products from the Products page first.
          </p>
        )}
      </Card>
    </div>
  );
};

export default Scan;

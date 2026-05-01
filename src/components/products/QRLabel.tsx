import { useEffect, useRef } from "react";
import QRCode from "qrcode";
import { DEFAULT_LABEL_TEXT, SHOP_NAME } from "@/lib/inventory";

interface Props {
  value: string;
  qrCodeValue?: string | null;
  shopName?: string;
  productName: string;
  model?: string | null;
  imei?: string | null;
  labelText?: string | null;
  size?: number;
}

export const QRLabel = ({
  value,
  qrCodeValue,
  shopName = SHOP_NAME,
  productName,
  model,
  imei,
  labelText,
  size = 112,
}: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) {
      void QRCode.toCanvas(ref.current, value, {
        width: size,
        margin: 1,
        color: {
          dark: "#111827",
          light: "#ffffff",
        },
      });
    }
  }, [value, size]);

  return (
    <div className="inline-flex w-[72mm] min-h-[42mm] flex-col rounded-xl border border-slate-300 bg-white p-3 text-left text-black shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            {shopName}
          </div>
          <div className="mt-1 text-sm font-bold leading-tight text-slate-900">
            {productName}
          </div>
          {model && <div className="mt-1 text-[11px] text-slate-600">{model}</div>}
          {imei && (
            <div className="mt-2 break-all text-[10px] font-mono text-slate-700">
              IMEI/Serial: {imei}
            </div>
          )}
        </div>

        <canvas ref={ref} className="shrink-0 rounded-md border border-slate-200" />
      </div>

      {qrCodeValue && (
        <div className="mt-1 break-all font-mono text-[9px] text-slate-500">{qrCodeValue}</div>
      )}
      <div className="mt-2 border-t border-slate-200 pt-2 text-[10px] text-slate-500">
        {labelText || DEFAULT_LABEL_TEXT}
      </div>
    </div>
  );
};

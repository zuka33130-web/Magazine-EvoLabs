import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export async function handleLiveScanRequest(
  _req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const { exec } = await import('child_process');
  const isWindows = process.platform === 'win32';
  const timestamp = new Date().toISOString();
  const requestId =
    typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `req-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (!isWindows) {
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        error: 'AUTODETECTION_FAILED',
        code: 'PLATFORM_NOT_SUPPORTED',
        platform: process.platform,
        hardware: null,
        message:
          'Live scan del servidor requiere entorno Windows con PowerShell/CIM o conexión a EVO Local Agent en la PC del usuario.',
        timestamp,
        requestId,
      })
    );
    return;
  }

  exec(
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$c=Get-CimInstance Win32_Processor | Select-Object -First 1; $v=Get-CimInstance Win32_VideoController | Select-Object -First 1; $m=Get-CimInstance Win32_PhysicalMemory; $firstMem=$m | Select-Object -First 1; $cfgSpeed=if($firstMem.ConfiguredClockSpeed){$firstMem.ConfiguredClockSpeed}else{$firstMem.Speed}; [PSCustomObject]@{CPU=$c.Name; Cores=$c.NumberOfCores; Threads=$c.NumberOfLogicalProcessors; GPU=$v.Name; VRAM_GB=if($v.AdapterRAM){[math]::Round($v.AdapterRAM/1GB,1)}else{0}; RAM_GB=[math]::Round(($m | Measure-Object Capacity -Sum).Sum/1GB,1); RAM_Speed=$cfgSpeed; RAM_Spd_Speed=$firstMem.Speed; Provenance=\'SYSTEM_REPORTED\'} | ConvertTo-Json -Compress"',
    (error: any, stdout: string) => {
      if (error || !stdout?.trim()) {
        res.statusCode = 503;
        res.end(
          JSON.stringify({
            error: 'AUTODETECTION_FAILED',
            code: 'CIM_QUERY_FAILED',
            platform: 'win32',
            hardware: null,
            message: 'No se pudo consultar Win32_Processor / Win32_VideoController en este host Windows.',
            timestamp,
            requestId,
          })
        );
      } else {
        res.statusCode = 200;
        res.end(stdout.trim());
      }
    }
  );
}

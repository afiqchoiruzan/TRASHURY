import type { NextFunction, Request, Response } from 'express';

export function izinkanAsal(daftar: string[]) {
  const boleh = new Set(daftar);
  return (req: Request, res: Response, next: NextFunction): void => {
    const asal = req.header('origin');
    res.vary('Origin');
    if (!asal || !boleh.has(asal)) return next();

    res.set('Access-Control-Allow-Origin', asal);
    res.set('Access-Control-Expose-Headers', 'Content-Disposition');
    if (req.method === 'OPTIONS' && req.header('access-control-request-method')) {
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Max-Age', '600');
      res.status(204).end();
      return;
    }
    next();
  };
}

import { handleHealth, sendResult, type ServerlessReq, type ServerlessRes } from './_aiCore.js';

export default function handler(req: ServerlessReq, res: ServerlessRes): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET');
    sendResult(res, { status: 405, body: { error: 'Method not allowed.' } });
    return;
  }
  sendResult(res, handleHealth());
}

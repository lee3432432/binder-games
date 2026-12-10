// widget.signal.bz 로 들어오면 첫 화면을 시그널 실검 위젯 안내 페이지로 보여준다
export const config = { matcher: '/' };
export default function middleware(request) {
  const url = new URL(request.url);
  if (url.hostname === 'widget.signal.bz') {
    return new Response(null, { headers: { 'x-middleware-rewrite': new URL('/signal-widget/', request.url).toString() } });
  }
}

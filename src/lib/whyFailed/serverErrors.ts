/**
 * Server errors in plain words -- for the owner's Refusal Counts screen.
 *
 * The API tallies every unexpected error as "ClassName: first line of the
 * message" (bootstrap/app.php, countRefusal), with digits turned into # and
 * quoted values into "…". That is still enough to recognise the common ones,
 * so this file maps those patterns to what happened, the likely cause and what
 * to do. The words live in the locale files under problemReports.serverErrors.
 * <id>.{what,cause,fix}; only the patterns live here.
 *
 * Rules are tried in order, so a specific one goes above its family.
 */

export type ServerErrorId =
  | 'smtpWebLogin'
  | 'smtpAuthRejected'
  | 'smtpAuth'
  | 'smtpConnect'
  | 'smtpOther'
  | 'routeNotFound'
  | 'methodNotAllowed'
  | 'recordNotFound'
  | 'database'
  | 'unauthenticated'
  | 'tooManyRequests'
  | 'tooLarge'
  | 'outOfMemory'
  | 'timeLimit'
  | 'connectionFailed'
  | 'codeError';

const RULES: { re: RegExp; id: ServerErrorId }[] = [
  /* -- e-mail (SMTP) ----------------------------------------------------- */
  { re: /Failed to authenticate on SMTP server.*log in (via|with) your web browser/i, id: 'smtpWebLogin' },
  { re: /Failed to authenticate on SMTP server.*(Username and Password not accepted|Authentication (unsuccessful|failed)|Invalid (login|credentials)|BadCredentials)/i, id: 'smtpAuthRejected' },
  { re: /Failed to authenticate on SMTP server/i, id: 'smtpAuth' },
  { re: /^TransportException: (Connection could not be established|Unable to connect)/i, id: 'smtpConnect' },
  { re: /^TransportException:/i, id: 'smtpOther' },

  /* -- addresses and records --------------------------------------------- */
  { re: /^(NotFoundHttpException|RouteNotFoundException|RoutingException)\b|The route .* could not be found/i, id: 'routeNotFound' },
  { re: /^MethodNotAllowedHttpException\b|method is not supported for (this )?route/i, id: 'methodNotAllowed' },
  { re: /^ModelNotFoundException\b|No query results for model/i, id: 'recordNotFound' },

  /* -- database ----------------------------------------------------------- */
  { re: /^(QueryException|PDOException)\b/i, id: 'database' },

  /* -- sign-in and limits -------------------------------------------------- */
  { re: /^(AuthenticationException|TokenMismatchException)\b|^Unauthenticated/i, id: 'unauthenticated' },
  { re: /^ThrottleRequestsException\b|Too Many Attempts/i, id: 'tooManyRequests' },
  { re: /^PostTooLargeException\b/i, id: 'tooLarge' },
  { re: /Allowed memory size of .* exhausted/i, id: 'outOfMemory' },
  { re: /Maximum execution time of .* exceeded/i, id: 'timeLimit' },

  /* -- other servers the API talks to (SMS gateway, payment, …) ----------- */
  { re: /^(ConnectException|ConnectionException|RequestException)\b|cURL error/i, id: 'connectionFailed' },

  /* -- a fault in the code itself ----------------------------------------- */
  { re: /^(ErrorException|TypeError|Error|ArgumentCountError|DivisionByZeroError|ValueError|BadMethodCallException|InvalidArgumentException|LogicException|RuntimeException|UnexpectedValueException|ViewException)\b|Undefined (array key|variable|index|offset|property)|Attempt to read property|Call to (a member function|undefined method)/i, id: 'codeError' },
];

const normalise = (message: string): string =>
  String(message ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The id of the plain-words explanation for a server error, or null when it is not one we know. */
export const explainServerError = (message: string): ServerErrorId | null => {
  const text = normalise(message);
  if (!text) return null;
  return RULES.find((rule) => rule.re.test(text))?.id ?? null;
};

/**
 * Whether a tallied message only says a list came back empty -- "No employees
 * found", "No stock items found for the given criteria." -- rather than that
 * something broke.
 *
 * ⚠️ WHY THESE ARE IN THE TALLY AT ALL. The API's notFound() counts every
 * answer it gives, and screens call it for an empty search as much as for a
 * missing record. An empty list is an ordinary answer, and dozens of them were
 * crowding the mail failures off the top of Refusal Counts. A single missing
 * record ("Voucher not found") does not start with "No" and stays counted.
 */
export const isEmptyListMessage = (message: string): boolean =>
  /^No\b.{1,80}?\b(found|available)\b/i.test(normalise(message));

/** The route the API records when the error did not come from a web request (a queued job, a scheduled command). */
export const isBackgroundRoute = (route?: string | null): boolean =>
  !route || route === '/unknown' || route === 'unknown';

/**
 * The server's own reason for a failure, whatever shape it came back in: a
 * thunk's rejectWithValue string, an axios error, or a { message } object
 * (owner, 31 Dec 2026: "say why it could not be saved"). Empty when there is none.
 */
export const failureReason = (err: any): string => {
  if (typeof err === 'string') return err.trim();
  const data = err?.response?.data;
  const firstFieldError = data?.errors && typeof data.errors === 'object'
    ? Object.values(data.errors as Record<string, unknown>).flat().find((m) => typeof m === 'string')
    : undefined;
  return String(firstFieldError || data?.message || err?.message || '').trim();
};

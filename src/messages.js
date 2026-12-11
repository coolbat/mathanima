// API error and email text in both languages. The studio sends X-FV-Lang.
export const MESSAGES = {
  zh: {
    sameOrigin: '请在当前页面操作。', notJson: '请求格式应为 JSON。', tooLong: '提交内容太长。', noBody: '缺少提交内容。',
    badJson: '提交内容不是有效的 JSON 对象。', tooMany: '操作太频繁，请稍后再试。', badCursor: '分页位置无效，请刷新作品列表。',
    badName: '请填写作品名（1–40 字）。', badAuthor: '请填写昵称（1–24 字）。', reservedAuthor: '该昵称保留给官方示例，请换一个昵称。',
    badProject: '作品参数无效，请重新打开编辑器后提交。', badSource: 'Remix 来源无效。', sourceGone: '原作品已不存在，可移除来源后重新发布。',
    noRetract: '缺少作品的撤回权限。', cannotRetract: '无法撤回此作品，请在发布作品的浏览器中重试。', notAllowed: '不支持此操作。',
    noWork: '找不到这件作品。', noApi: '此接口不存在。', unavailable: '服务暂时不可用，请稍后重试。',
    aiOff: 'AI 生成还没有启用，可以先用本地匹配。', badPrompt: '请写 1–200 字的画面描述。', aiFailed: 'AI 这次没能给出可用的方案，请换个说法再试。',
    signInFirst: '请先登录，再用 AI 生成；也可以在「AI 设置」里填自己的 API key。',
    badOwnKey: '自己的 API key 设置不完整，请在「AI 设置」里检查服务商、模型和密钥。',
    ownKeyInvalid: '服务商拒绝了这个 API key，请检查后重新填写。', ownKeyCredit: '这个 API key 的余额或额度不足，请到服务商那里充值。',
    ownKeyLimit: '服务商对这个 API key 限流了，请稍后再试。', ownKeyModel: '服务商不接受这个请求，请检查模型名称。',
    ownKeyRegion: '这个服务商不接受来自你所在地区的请求（请求从离你最近的 Cloudflare 机房发出）。请换成 DeepSeek 或 Kie.ai。',
    ownKeyTimeout: '服务商太久没有回应，请稍后再试，或换个更快的模型。', ownKeyDown: '服务商暂时不可用，请稍后再试。', userLimit: '今天的 AI 生成次数用完了（{limit} 次），明天再来。',
    budgetLimit: '今天所有人的 AI 生成额度已用完，明天再来，或先用本地匹配。',
    badEmail: '请填写有效的邮箱地址。', codeWait: '验证码刚发过，请 {seconds} 秒后再试。', codeDaily: '这个邮箱今天收到的验证码太多了，请明天再试。', authOff: '登录暂时不可用，请稍后再试。',
    emailDaily: '今天的登录邮件已经发到上限，请明天再试。不登录也能用自己的 API key 生成。',
    emailFailed: '验证码没能发出，请检查邮箱地址后重试。', badCode: '验证码不对，请再输一次。', codeExpired: '验证码已过期或已用完，请重新获取。',
    emailSubject: '公式生命登录验证码：{code}',
    emailText: '你的公式生命登录验证码是 {code}，10 分钟内有效。\n\n如果不是你本人在登录，忽略这封邮件即可。',
  },
  en: {
    sameOrigin: 'Please use the studio page for this.', notJson: 'The request must be JSON.', tooLong: 'The request is too long.',
    noBody: 'The request is empty.', badJson: 'The request is not a valid JSON object.', tooMany: 'Too many requests. Please wait a moment.',
    badCursor: 'That page of works is no longer valid. Refresh the list.', badName: 'Please add a title (1–40 characters).',
    badAuthor: 'Please add a name (1–24 characters).', reservedAuthor: 'That name is reserved for official examples. Please choose another.',
    badProject: 'The settings are invalid. Reopen the studio and try again.', badSource: 'The remix source is invalid.',
    sourceGone: 'The original work is gone. Remove the source and publish again.', noRetract: 'The take-down key is missing.',
    cannotRetract: 'This work can only be taken down from the browser that published it.', notAllowed: 'This action is not supported.',
    noWork: 'This work could not be found.', noApi: 'This endpoint does not exist.', unavailable: 'The service is unavailable. Please try again later.',
    aiOff: 'AI generation is not enabled yet. Local matching still works.', badPrompt: 'Please describe the picture in 1–200 characters.',
    aiFailed: 'The AI could not produce a usable idea this time. Try putting it another way.',
    signInFirst: 'Sign in to use AI generation, or add your own API key in AI settings.',
    badOwnKey: 'Your own API key settings are incomplete. Check the service, model and key in AI settings.',
    ownKeyInvalid: 'The service rejected this API key. Check it and enter it again.',
    ownKeyCredit: 'This API key has no balance or credits left. Top up with the service.',
    ownKeyLimit: 'The service is rate-limiting this key. Try again in a moment.', ownKeyModel: 'The service refused the request. Check the model name.',
    ownKeyRegion: 'This service does not accept requests from your region (they leave from the Cloudflare data center nearest you). Switch to DeepSeek or Kie.ai.',
    ownKeyTimeout: 'The service took too long to answer. Try again, or pick a faster model.', ownKeyDown: 'The service is unavailable right now. Try again later.', userLimit: 'You have used today’s {limit} AI generations. Come back tomorrow.',
    budgetLimit: 'Today’s AI generations are used up for everyone. Come back tomorrow, or use local matching.',
    badEmail: 'Please enter a valid email address.', codeWait: 'A code was just sent. Try again in {seconds} seconds.',
    codeDaily: 'This address has had too many codes today. Please try again tomorrow.',
    emailDaily: 'Today’s sign-in emails have reached their limit. Try again tomorrow, or generate with your own API key without signing in.',
    authOff: 'Sign-in is unavailable right now. Please try again later.', emailFailed: 'The code could not be sent. Check the address and try again.',
    badCode: 'That code is not right. Please try again.', codeExpired: 'The code has expired or been used up. Request a new one.',
    emailSubject: 'Your MathAnima sign-in code: {code}',
    emailText: 'Your MathAnima sign-in code is {code}. It works for 10 minutes.\n\nIf you did not try to sign in, you can ignore this email.',
  },
};

export const langOf = request => (request.headers.get('X-FV-Lang') === 'en' ? 'en' : 'zh');
export function message(lang, key, vars = {}) {
  let text = MESSAGES[lang]?.[key] ?? MESSAGES.zh[key] ?? key;
  for (const [name, value] of Object.entries(vars)) text = text.split('{' + name + '}').join(String(value));
  return text;
}

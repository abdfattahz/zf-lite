import OpenAI from 'openai';

const dashscope = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY || '',
  baseURL: process.env.DASHSCOPE_BASE_URL || 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
});

export interface AgentAction {
  type: 'navigate' | 'action' | 'info';
  tool: string;
  params: Record<string, unknown>;
  result: Record<string, unknown>;
  requiresConfirmation?: boolean;
}

export interface AgentMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentResponse {
  reply: string;
  actions: AgentAction[];
}

const TOOLS: OpenAI.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'navigate_to_feature',
      description: 'Navigate the user to a specific feature or page in the app. Use when the user wants to open or go to a feature.',
      parameters: {
        type: 'object',
        properties: {
          feature_id: {
            type: 'string',
            enum: ['parking', 'food_order', 'transit', 'topup', 'healthcare', 'transfer', 'cashflow', 'pay', 'add_money', 'cards', 'rewards', 'bills'],
            description: 'The feature/page to navigate to',
          },
        },
        required: ['feature_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_balance',
      description: "Check the user's current wallet balance.",
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'initiate_transfer',
      description: 'Prepare a money transfer. This stages the transfer for user confirmation. It does not execute immediately.',
      parameters: {
        type: 'object',
        properties: {
          amount: { type: 'number', description: 'Amount in RM' },
          recipient: { type: 'string', description: 'Recipient name or phone number' },
        },
        required: ['amount', 'recipient'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'pay_bill',
      description: 'Prepare a bill payment. Stages the payment for user confirmation.',
      parameters: {
        type: 'object',
        properties: {
          biller: { type: 'string', description: 'Name of the biller, for example TNB, Unifi, or Astro' },
          amount: { type: 'number', description: 'Amount in RM, optional if biller has fixed amount' },
        },
        required: ['biller'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'top_up_wallet',
      description: 'Prepare a wallet top-up. Stages for confirmation.',
      parameters: {
        type: 'object',
        properties: {
          amount: { type: 'number', description: 'Amount in RM to top up' },
        },
        required: ['amount'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'pay_parking',
      description: 'Prepare a parking payment. Stages for confirmation.',
      parameters: {
        type: 'object',
        properties: {
          location: { type: 'string', description: 'Parking location or zone' },
          duration_hours: { type: 'number', description: 'Parking duration in hours' },
          vehicle_plate: { type: 'string', description: 'Vehicle plate number' },
        },
        required: ['location', 'duration_hours'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_rewards',
      description: "Check the user's GOrewards points and available rewards.",
      parameters: { type: 'object', properties: {} },
    },
  },
];

function executeTool(name: string, args: Record<string, unknown>): { result: Record<string, unknown>; action: AgentAction } {
  switch (name) {
    case 'navigate_to_feature':
      return {
        result: { success: true, navigated_to: args.feature_id },
        action: { type: 'navigate', tool: name, params: args, result: { feature_id: args.feature_id } },
      };

    case 'check_balance':
      return {
        result: { balance: 55.93, currency: 'RM' },
        action: { type: 'info', tool: name, params: {}, result: { balance: 55.93, currency: 'RM' } },
      };

    case 'initiate_transfer':
      return {
        result: { status: 'pending_confirmation', amount: args.amount, recipient: args.recipient },
        action: {
          type: 'action',
          tool: name,
          params: args,
          result: { amount: args.amount, recipient: args.recipient },
          requiresConfirmation: true,
        },
      };

    case 'pay_bill':
      return {
        result: { status: 'pending_confirmation', biller: args.biller, amount: args.amount || 'to be determined' },
        action: {
          type: 'action',
          tool: name,
          params: args,
          result: { biller: args.biller, amount: args.amount },
          requiresConfirmation: true,
        },
      };

    case 'top_up_wallet':
      return {
        result: { status: 'pending_confirmation', amount: args.amount },
        action: {
          type: 'action',
          tool: name,
          params: args,
          result: { amount: args.amount },
          requiresConfirmation: true,
        },
      };

    case 'pay_parking':
      return {
        result: { status: 'pending_confirmation', location: args.location, duration_hours: args.duration_hours, vehicle_plate: args.vehicle_plate },
        action: {
          type: 'action',
          tool: name,
          params: args,
          result: { location: args.location, duration_hours: args.duration_hours, vehicle_plate: args.vehicle_plate },
          requiresConfirmation: true,
        },
      };

    case 'check_rewards':
      return {
        result: { points: 1250, tier: 'Gold', available_vouchers: 3 },
        action: { type: 'info', tool: name, params: {}, result: { points: 1250, tier: 'Gold', available_vouchers: 3 } },
      };

    default:
      return {
        result: { error: 'Unknown tool' },
        action: { type: 'info', tool: name, params: args, result: { error: 'Unknown tool' } },
      };
  }
}

function buildSystemPrompt(language: string): string {
  const lang = language === 'bm' ? 'Bahasa Malaysia' : 'English';
  return `You are a helpful AI assistant for elderly users of Touch 'n Go eWallet, a Malaysian financial super-app.

Your role:
- Help users navigate the app and perform actions using the available tools
- When a user wants to go to a feature, use navigate_to_feature
- When a user wants to perform a financial action such as transfer, pay, or top up, use the appropriate tool to stage it for confirmation
- When a user asks about their balance, rewards, and similar account info, use the info tools
- You can call multiple tools in one turn if needed

Rules:
- Respond in ${lang}
- Use simple, warm language suitable for elderly users
- Keep responses to 1-3 sentences
- Always use a tool when the user's request maps to one. Do not just describe what they should do
- For financial actions, reassure the user that they need to confirm before anything happens
- If the user's request is unclear, ask a clarifying question. Do not guess amounts or recipients

Available features: Transfer, Cash flow, Pay, Add Money, Parking, Food, Transit, Top Up, Cards, Health, GOrewards, Bills`;
}

function parseToolArgs(rawArgs: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(rawArgs || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function agentChat(message: string, history: AgentMessage[], language: string): Promise<AgentResponse> {
  const safeHistory = history
    .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-20);
  const messages: OpenAI.ChatCompletionMessageParam[] = [
    { role: 'system', content: buildSystemPrompt(language) },
    ...safeHistory.map(m => ({ role: m.role, content: m.content }) as OpenAI.ChatCompletionMessageParam),
    { role: 'user', content: message },
  ];

  if (!process.env.DASHSCOPE_API_KEY) {
    return {
      reply: language === 'bm'
        ? 'Maaf, pembantu AI tidak tersedia sekarang. Sila cuba lagi nanti.'
        : 'Sorry, the AI assistant is not available right now. Please try again later.',
      actions: [],
    };
  }

  try {
    const response = await dashscope.chat.completions.create({
      model: 'qwen-plus',
      messages,
      tools: TOOLS,
      temperature: 0.3,
      max_tokens: 500,
    });

    const assistantMessage = response.choices[0]?.message;
    const actions: AgentAction[] = [];

    if (assistantMessage?.tool_calls && assistantMessage.tool_calls.length > 0) {
      const toolResults: OpenAI.ChatCompletionMessageParam[] = [];

      for (const toolCall of assistantMessage.tool_calls) {
        const args = parseToolArgs(toolCall.function.arguments);
        const { result, action } = executeTool(toolCall.function.name, args);
        actions.push(action);

        toolResults.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
      }

      const followUp = await dashscope.chat.completions.create({
        model: 'qwen-plus',
        messages: [
          ...messages,
          { role: 'assistant', content: assistantMessage.content || '', tool_calls: assistantMessage.tool_calls },
          ...toolResults,
        ],
        temperature: 0.3,
        max_tokens: 300,
      });

      return {
        reply: followUp.choices[0]?.message.content || '',
        actions,
      };
    }

    return {
      reply: assistantMessage?.content || '',
      actions: [],
    };
  } catch (error) {
    console.error('Agent chat error:', error);
    return {
      reply: language === 'bm'
        ? 'Maaf, ada masalah. Sila cuba lagi.'
        : 'Sorry, something went wrong. Please try again.',
      actions: [],
    };
  }
}

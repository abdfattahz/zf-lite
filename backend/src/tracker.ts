import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import featureConfig from '../config/feature-registry.json' with { type: 'json' };

const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'ap-southeast-1' });
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.DYNAMODB_USAGE_TABLE || 'adaptive-ui-usage';

interface UsageEvent {
  userId: string;
  featureId: string;
  source: string;
  timestamp: string;
}

let inMemoryEvents: UsageEvent[] = [];
let dynamoAvailable: boolean | null = null;

async function checkDynamo(): Promise<boolean> {
  if (dynamoAvailable !== null) return dynamoAvailable;
  try {
    await docClient.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'userId = :uid',
      ExpressionAttributeValues: { ':uid': 'test' },
      Limit: 1,
    }));
    dynamoAvailable = true;
  } catch {
    dynamoAvailable = false;
  }
  return dynamoAvailable;
}

export async function trackUsage(event: UsageEvent): Promise<void> {
  if (await checkDynamo()) {
    try {
      await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: event }));
      return;
    } catch (e) {
      console.error('DynamoDB write failed:', e);
      dynamoAvailable = false;
    }
  }
  inMemoryEvents.push(event);
}

export async function getUserEvents(userId: string): Promise<UsageEvent[]> {
  if (await checkDynamo()) {
    try {
      const result = await docClient.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'userId = :uid',
        ExpressionAttributeValues: { ':uid': userId },
        ScanIndexForward: false,
      }));
      return (result.Items || []) as UsageEvent[];
    } catch {
      dynamoAvailable = false;
    }
  }
  return inMemoryEvents.filter(e => e.userId === userId);
}

function decay(timeSinceMs: number): number {
  return Math.exp(-timeSinceMs / featureConfig.decayHalflifeMs);
}

export async function computeScores(userId: string): Promise<Record<string, number>> {
  const events = await getUserEvents(userId);
  const now = Date.now();
  const scores: Record<string, number> = {};

  for (const f of featureConfig.features) {
    scores[f.id] = f.basePriority;
  }

  const weights = featureConfig.sourceWeights as Record<string, number>;

  for (const event of events) {
    const weight = weights[event.source] ?? 0;
    const timeSince = now - new Date(event.timestamp).getTime();
    scores[event.featureId] = (scores[event.featureId] ?? 0) + weight * decay(timeSince);
  }

  return scores;
}

export async function getAdaptiveFeatures(userId: string): Promise<string[]> {
  const scores = await computeScores(userId);

  return Object.entries(scores)
    .filter(([, score]) => score >= featureConfig.promotionThreshold)
    .sort(([, a], [, b]) => b - a)
    .slice(0, featureConfig.maxLiteFeatures)
    .map(([id]) => id);
}

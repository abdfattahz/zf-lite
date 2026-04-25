import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { v4 as uuidv4 } from 'uuid';

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || 'ap-southeast-1',
});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'adaptive-ui-logs';

export interface LogEntry {
  id: string;
  raw_input: string;
  input_type: string;
  extracted_keywords: string[];
  mapped_intent: string;
  suggested_app: string | null;
  suggestion_copy: string;
  language: string;
  timestamp: string;
  is_fallback: boolean;
  caregiver_signal: string;
}

export interface RecommendationFeedbackEntry {
  id: string;
  type: 'recommendation_feedback';
  suggestId: string;
  userId: string;
  action: 'accepted_primary' | 'accepted_secondary' | 'dismissed' | 'ignored';
  featureId?: string;
  timestamp: string;
}

let inMemoryLogs: LogEntry[] = [];
let inMemoryRecommendationFeedback: RecommendationFeedbackEntry[] = [];

async function useDynamo(): Promise<boolean> {
  try {
    await docClient.send(new ScanCommand({ TableName: TABLE_NAME, Limit: 1 }));
    return true;
  } catch {
    return false;
  }
}

let dynamoAvailable: boolean | null = null;

export async function logInteraction(entry: Omit<LogEntry, 'id' | 'timestamp'>): Promise<LogEntry> {
  const logEntry: LogEntry = {
    ...entry,
    id: uuidv4(),
    timestamp: new Date().toISOString(),
  };

  if (dynamoAvailable === null) {
    dynamoAvailable = await useDynamo();
  }

  if (dynamoAvailable) {
    try {
      await docClient.send(new PutCommand({
        TableName: TABLE_NAME,
        Item: logEntry,
      }));
    } catch (error) {
      console.error('DynamoDB write failed, using in-memory:', error);
      dynamoAvailable = false;
      inMemoryLogs.push(logEntry);
    }
  } else {
    inMemoryLogs.push(logEntry);
  }

  return logEntry;
}

export async function getLogs(intentFilter?: string): Promise<LogEntry[]> {
  if (dynamoAvailable) {
    try {
      if (intentFilter) {
        const result = await docClient.send(new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: 'intent-index',
          KeyConditionExpression: 'mapped_intent = :intent',
          ExpressionAttributeValues: { ':intent': intentFilter },
          Limit: 50,
          ScanIndexForward: false,
        }));
        return (result.Items || []) as LogEntry[];
      }

      const result = await docClient.send(new ScanCommand({
        TableName: TABLE_NAME,
        Limit: 50,
      }));
      const items = (result.Items || []) as LogEntry[];
      return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    } catch (error) {
      console.error('DynamoDB read failed, using in-memory:', error);
    }
  }

  let logs = [...inMemoryLogs];
  if (intentFilter) {
    logs = logs.filter(l => l.mapped_intent === intentFilter);
  }
  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 50);
}

export async function logRecommendationFeedback(
  entry: Omit<RecommendationFeedbackEntry, 'id' | 'timestamp' | 'type'>
): Promise<RecommendationFeedbackEntry> {
  const feedbackEntry: RecommendationFeedbackEntry = {
    ...entry,
    id: uuidv4(),
    type: 'recommendation_feedback',
    timestamp: new Date().toISOString(),
  };

  if (dynamoAvailable === null) {
    dynamoAvailable = await useDynamo();
  }

  if (dynamoAvailable) {
    try {
      await docClient.send(new PutCommand({
        TableName: TABLE_NAME,
        Item: feedbackEntry,
      }));
    } catch (error) {
      console.error('DynamoDB feedback write failed, using in-memory:', error);
      dynamoAvailable = false;
      inMemoryRecommendationFeedback.push(feedbackEntry);
    }
  } else {
    inMemoryRecommendationFeedback.push(feedbackEntry);
  }

  return feedbackEntry;
}

export async function getRecommendationStats(): Promise<{
  total: number;
  accepted: number;
  dismissed: number;
  ignored: number;
  acceptanceRate: number;
}> {
  let feedback = [...inMemoryRecommendationFeedback];

  if (dynamoAvailable) {
    try {
      const result = await docClient.send(new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: '#type = :type',
        ExpressionAttributeNames: { '#type': 'type' },
        ExpressionAttributeValues: { ':type': 'recommendation_feedback' },
      }));
      feedback = (result.Items || []) as RecommendationFeedbackEntry[];
    } catch (error) {
      console.error('DynamoDB feedback read failed, using in-memory:', error);
    }
  }

  const total = feedback.length;
  const accepted = feedback.filter(f => f.action === 'accepted_primary' || f.action === 'accepted_secondary').length;
  const dismissed = feedback.filter(f => f.action === 'dismissed').length;
  const ignored = feedback.filter(f => f.action === 'ignored').length;

  return {
    total,
    accepted,
    dismissed,
    ignored,
    acceptanceRate: total > 0 ? Math.round((accepted / total) * 100) : 0,
  };
}

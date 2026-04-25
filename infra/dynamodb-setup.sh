#!/bin/bash
# Create DynamoDB table for adaptive-ui-framework pattern logging

TABLE_NAME="${DYNAMODB_TABLE_NAME:-adaptive-ui-logs}"
REGION="${AWS_REGION:-ap-southeast-1}"

echo "Creating DynamoDB table: $TABLE_NAME in $REGION"

aws dynamodb create-table \
  --table-name "$TABLE_NAME" \
  --attribute-definitions \
    AttributeName=id,AttributeType=S \
    AttributeName=timestamp,AttributeType=S \
    AttributeName=mapped_intent,AttributeType=S \
  --key-schema \
    AttributeName=id,KeyType=HASH \
    AttributeName=timestamp,KeyType=RANGE \
  --global-secondary-indexes \
    '[{
      "IndexName": "intent-index",
      "KeySchema": [{"AttributeName": "mapped_intent", "KeyType": "HASH"}, {"AttributeName": "timestamp", "KeyType": "RANGE"}],
      "Projection": {"ProjectionType": "ALL"},
      "ProvisionedThroughput": {"ReadCapacityUnits": 5, "WriteCapacityUnits": 5}
    }]' \
  --provisioned-throughput ReadCapacityUnits=5,WriteCapacityUnits=5 \
  --region "$REGION"

echo "Table $TABLE_NAME created successfully."

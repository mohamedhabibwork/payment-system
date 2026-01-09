#!/bin/bash

# Generate TypeScript interfaces from proto files
# This script uses @grpc/proto-loader at runtime instead of ts-proto code generation

echo "gRPC proto files are ready to use with @grpc/proto-loader"
echo "Proto files located in: libs/proto/src/"
echo "Services will load them at runtime"

# If you want to generate TypeScript types, uncomment below and install ts-proto:
# npx protoc --plugin=./node_modules/.bin/protoc-gen-ts_proto \
#   --ts_proto_out=libs/proto/src/generated \
#   --ts_proto_opt=outputServices=grpc-js,env=node,esModuleInterop=true \
#   libs/proto/src/*.proto

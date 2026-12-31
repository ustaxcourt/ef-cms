ARG TARGETARCH=amd64
FROM public.ecr.aws/docker/library/node:26.15.1

RUN apt-get update && \
	apt-get install -y awscli && \
	apt-get clean


ARG AWS_REGION
ARG WEBSOCKET_API_GATEWAY_ID

ENV AWS_REGION=${AWS_REGION}
ENV WEBSOCKET_API_GATEWAY_ID=${WEBSOCKET_API_GATEWAY_ID}

WORKDIR /usr/src/app

COPY . .
RUN npm ci

RUN npm install -g ts-node@10.9.2 typescript@npm:@typescript/typescript6@6.0.2
CMD ["ts-node", "src/docketEntryBatchDownloader.ts"]

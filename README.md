# WhatsApp News Bot Studio

A comprehensive solution for automated news monitoring, script generation, and WhatsApp messaging with AI integration.

## Features

- **WhatsApp Integration**: Automated messaging using WhatsApp Web API
- **AI-Powered Content Generation**: Integration with Perplexity AI and Gemini AI
- **News Monitoring**: Automated tracking of news sources
- **Script Generation**: Creates scripts for Pakistani news channels
- **Video Processing**: Advanced video editing capabilities
- **Web Dashboard**: Real-time monitoring and control interface
- **Analytics**: Track message delivery and engagement

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- NPM or Yarn
- API keys for Perplexity AI and Gemini AI (optional)

### Installation

1. Clone the repository
   ```
   git clone https://github.com/neuralflow-ai/studio.git
   cd studio
   ```

2. Install dependencies
   ```
   npm install
   ```

3. Configure environment variables
   ```
   cp .env.example .env
   ```
   Edit the `.env` file with your API keys and WhatsApp group configurations

### Running the Application

1. Start the WhatsApp bot
   ```
   npm run start
   ```

2. Start the web interface
   ```
   npm run start:web
   ```

3. Access the dashboard at http://localhost:3002

## Architecture

The application consists of two main components:

1. **WhatsApp Bot** (`whatsapp-bot.js`): Handles WhatsApp messaging and integration
2. **Web Server** (`server.js`): Provides a management interface and API endpoints

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- [WhatsApp Web.js](https://github.com/pedroslopez/whatsapp-web.js)
- [Express](https://expressjs.com/)
- [Socket.IO](https://socket.io/)
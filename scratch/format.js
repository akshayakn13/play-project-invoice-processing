const { google } = require('googleapis');
async function run() {
  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: 'c:/Users/aksha/OneDrive/Desktop/agentic ai learning tools/google sheet api.json',
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });
    const sheets = google.sheets({ version: 'v4', auth });
    
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: '1eQEnaRNI25dlHd6Wn8Z82eP4S5TxcuXqfpHpaH4VX3U',
      requestBody: {
        requests: [
          {
            addConditionalFormatRule: {
              rule: {
                ranges: [
                  {
                    sheetId: 0,
                    startRowIndex: 1,
                    startColumnIndex: 0,
                    endColumnIndex: 6
                  }
                ],
                booleanRule: {
                  condition: {
                    type: 'CUSTOM_FORMULA',
                    values: [
                      {
                        userEnteredValue: '=UPPER($E2)="HIGH"'
                      }
                    ]
                  },
                  format: {
                    backgroundColor: {
                      red: 1.0,
                      green: 0.8,
                      blue: 0.8
                    },
                    textFormat: {
                      foregroundColor: {
                        red: 0.6,
                        green: 0.0,
                        blue: 0.0
                      },
                      bold: true
                    }
                  }
                }
              },
              index: 0
            }
          }
        ]
      }
    });

    console.log('Conditional formatting added successfully!');
  } catch (err) {
    console.error('ERROR:', err.message);
  }
}
run();

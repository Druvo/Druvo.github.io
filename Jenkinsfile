// Copies the published site to the home server. The folder is replaced, so removed files disappear there too.
pipeline {
    agent any

    environment {
        REMOTE_HOST = '192.168.0.50'
        REMOTE_USER = 'druvo'
    }

    stages {
        stage('Checkout') {
            steps { checkout scm }
        }

        stage('Deploy to Corex') {
            steps {
                sshagent(['corex-ssh']) {
                    bat """
                        git archive --format=tar HEAD index.html stillopen.html data.json Zahid_resume.pdf css js img | ssh -o StrictHostKeyChecking=no %REMOTE_USER%@%REMOTE_HOST% "set -e; d=\$(mktemp -d); tar xf - -C \$d; test -s \$d/index.html; sudo tar czf /tmp/resume-backup-%BUILD_ID%.tar.gz -C /var/www resume; sudo chown -R www-data:www-data \$d; sudo chmod 755 \$d; sudo mv /var/www/resume \$d.old; sudo mv \$d /var/www/resume; sudo rm -rf \$d.old"
                    """
                }
            }
        }

        stage('Verify') {
            steps {
                sshagent(['corex-ssh']) {
                    bat """
                        ssh -o StrictHostKeyChecking=no %REMOTE_USER%@%REMOTE_HOST% "curl -fsS -o /dev/null https://resume.druvium.xyz/"
                    """
                }
            }
        }
    }
}

FROM apache/airflow:2.9.1

USER airflow
RUN mkdir -p /opt/airflow/data/raw /opt/airflow/logs
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
